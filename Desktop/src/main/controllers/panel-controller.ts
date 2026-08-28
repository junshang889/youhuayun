import { ActionMethod } from '@shared/types/action'
import type { BootstrapStatus } from '@shared/types/bootstrap'
import type { CheckoutResult, CouponResult, Order, PaymentMethod, Plan, UserInfo } from '@shared/types/commerce'
import type { InviteData, UserCommConfig } from '@shared/types/invite'
import type { GuestConfig } from '@shared/types/guest-config'
import { configService } from '../services/config-service'
import { fallbackProxyService } from '../services/fallback-proxy-service'
import { PanelApi, type LoginResult } from '../services/panel-api'
import { DEFAULT_TEST_URL, testNodeDelay, testNodesInBatches } from '../services/delay-service'
import {
  applySubscribeConfig,
  buildProxyCatalogFromCore,
  downloadSubscribeYaml,
  formatTrafficQuota,
  isSelectableProxy,
  normalizeProxyGroups,
  collectGroupNamesFromRaw,
  parseNodesFromYaml,
  parseProxyGroups,
  parseProxyNodes,
  pickPrimarySelectGroup,
  readSubscribeYaml
} from '../services/subscribe-service'
import { appStore } from '../services/store'
import { buildSupportUrl } from '../utils/support-url'
import { resolveInviteLinkBase } from '@shared/utils/invite-link'
import { isSubscribeExpired, isTrafficExhausted } from '@shared/utils/subscribe-status'
import { coreService } from '../services/core-service'
import { normalizeApiUrl } from '../utils/http'
import { vpnController } from './vpn-controller'
import { safeBroadcast } from '../utils/window-broadcast'

const POPUP_NOTICE_TAG = '弹窗'
const POPUP_COOLDOWN_MS = 24 * 60 * 60 * 1000
/** 订阅 YAML 自动刷新间隔（10 分钟） */
const SUBSCRIBE_AUTO_REFRESH_MS = 10 * 60 * 1000

function isAuthFailure(err: unknown): boolean {
  const ax = err as { response?: { status?: number } }
  if (ax.response?.status === 401 || ax.response?.status === 403) return true
  const msg = err instanceof Error ? err.message : String(err)
  return /401|403|unauthorized|登录已失效|登录失效|token.*invalid|token.*expired|auth.*expired/i.test(msg)
}

class PanelController {
  private api: PanelApi | null = null
  private panelType: 'v2board' | 'xboard' = 'v2board'
  private session: PanelSession = { isLoggedIn: false }
  private groups: ProxyGroup[] = []
  private nodes: ProxyNode[] = []
  private activeGroup = ''
  private selectedNode = ''
  private proxySource: ProxyState['source'] = 'none'
  private delayTestState: DelayTestState | undefined
  /** 测速过程中内存缓存，避免每个节点写盘 */
  private runtimeDelays: Record<string, number> | null = null
  private subscribeRefreshTimer: ReturnType<typeof setInterval> | null = null

  private bindApi(baseUrl: string, panelType?: 'v2board' | 'xboard', manual = false): void {
    const url = normalizeApiUrl(baseUrl, configService.apiPrefix)
    this.panelType = panelType ?? this.panelType
    if (manual) {
      configService.setManualBaseUrl(url)
    }
    this.api = new PanelApi(url, this.panelType)
    const auth = appStore.get('authData')
    if (auth?.trim()) {
      this.api.setAuthData(auth)
    }
    if (configService.apiNeedsProxy && configService.activeProxyUrl) {
      this.api.setProxyUrl(configService.activeProxyUrl)
    } else if (fallbackProxyService.isRunning) {
      this.api.setProxyUrl(fallbackProxyService.proxyUrl)
    }
    this.session.apiBaseUrl = url
  }

  private ensureApi(): PanelApi {
    if (!this.api) throw new Error('面板 API 未就绪，请先登录')
    return this.api
  }

  private emitSession(): void {
    safeBroadcast('panel:session', this.getSession())
  }

  private emitProxyState(): void {
    safeBroadcast('panel:proxyState', this.getProxyState())
  }

  private startSubscribeAutoRefresh(): void {
    this.stopSubscribeAutoRefresh()
    this.subscribeRefreshTimer = setInterval(() => {
      void this.refreshSubscribe(true).catch((e) => {
        console.warn('[panel] auto subscribe refresh failed:', e)
      })
    }, SUBSCRIBE_AUTO_REFRESH_MS)
  }

  private stopSubscribeAutoRefresh(): void {
    if (this.subscribeRefreshTimer) {
      clearInterval(this.subscribeRefreshTimer)
      this.subscribeRefreshTimer = null
    }
  }

  private resolvePanelType(cfg?: { panel_type?: string } | null): 'v2board' | 'xboard' {
    return cfg?.panel_type === 'xboard' ? 'xboard' : 'v2board'
  }

  private bindApiFromCachedConfig(): boolean {
    const cachedUrl = configService.baseUrl
    if (!cachedUrl?.trim()) return false
    this.panelType = this.resolvePanelType(configService.appConfig)
    this.bindApi(cachedUrl, this.panelType, false)
    console.info('[panel] 使用本地缓存 API:', cachedUrl)
    return true
  }

  private async restorePersistedSession(): Promise<void> {
    if (appStore.get('rememberLogin') === false) {
      console.info('[panel] 已关闭自动登录，跳过会话恢复')
      return
    }

    const auth = appStore.get('authData')
    const email = appStore.get('email')
    if (!auth?.trim() || !this.api) return

    this.api.setAuthData(auth)
    this.session = {
      ...this.session,
      isLoggedIn: true,
      authData: auth,
      email: email || undefined
    }

    try {
      await this.refreshSubscribe(true)
      await this.loadNodes()
      console.info('[panel] 已恢复登录会话', email || '')
    } catch (e) {
      if (isAuthFailure(e)) {
        console.warn('[panel] 本地登录凭证已失效，需重新登录')
        await this.logout()
        return
      }
      console.warn('[panel] 恢复会话时订阅同步失败，保留登录态:', e)
      try {
        await this.loadNodes()
      } catch (loadErr) {
        console.warn('[panel] 恢复节点列表失败:', loadErr)
      }
    }

    this.emitSession()
    this.emitProxyState()
    this.startSubscribeAutoRefresh()
  }

  private getStoredDelays(): Record<string, number> {
    return this.runtimeDelays ?? appStore.get('nodeDelays') ?? {}
  }

  private saveNodeDelay(name: string, delay: number): void {
    const delays = { ...this.getStoredDelays(), [name]: delay }
    appStore.set('nodeDelays', delays)
  }

  private clearNodeDelays(names: string[]): void {
    const delays = { ...this.getStoredDelays() }
    for (const name of names) delete delays[name]
    appStore.set('nodeDelays', delays)
  }

  private mergeNodeDelays(nodes: ProxyNode[]): ProxyNode[] {
    const stored = this.getStoredDelays()
    const sortKey = (delay?: number): number => {
      if (delay == null) return 99999
      if (delay < 0) return 99998
      return delay
    }
    return nodes
      .map((n) => ({ ...n, delay: stored[n.name] ?? n.delay }))
      .sort((a, b) => sortKey(a.delay) - sortKey(b.delay))
  }

  private syncDelaysToGroups(): void {
    this.groups = this.groups.map((g) => ({
      ...g,
      nodes: this.mergeNodeDelays(g.nodes)
    }))
    const active = this.groups.find((g) => g.name === this.activeGroup)
    if (active) this.nodes = active.nodes
  }

  getSelectedMap(): Record<string, string> {
    const node = appStore.get('selectedNode') || this.selectedNode
    if (!node) return {}

    if (appStore.get('proxyMode') === 'global') {
      const globalGroup =
        this.groups.find((g) => g.name.toUpperCase() === 'GLOBAL')?.name ?? 'GLOBAL'
      return { [globalGroup]: node }
    }

    const group = appStore.get('selectedGroup') || this.activeGroup
    if (group) return { [group]: node }
    return {}
  }

  /** 切换智能/全局后同步 Core 当前组的节点 */
  async onProxyModeChanged(mode: 'rule' | 'global'): Promise<void> {
    const node = this.selectedNode || appStore.get('selectedNode')
    if (!node || !coreService.isReady() || !vpnController.getStatus().running) return

    const group =
      mode === 'global'
        ? (this.groups.find((g) => g.name.toUpperCase() === 'GLOBAL')?.name ?? 'GLOBAL')
        : this.activeGroup || this.pickDefaultGroup(this.groups)
    if (!group) return

    await coreService.invoke(
      ActionMethod.changeProxy,
      JSON.stringify({ 'group-name': group, 'proxy-name': node })
    )
    await this.loadNodes()
  }

  getSession(): PanelSession {
    return { ...this.session }
  }

  getNodes(): ProxyNode[] {
    return this.nodes
  }

  getProxyState(): ProxyState {
    return {
      groups: this.groups,
      activeGroup: this.activeGroup,
      nodes: this.nodes,
      selectedNode: this.selectedNode || undefined,
      source: this.proxySource,
      delayTest: this.delayTestState
    }
  }

  getTrafficQuota(): TrafficQuota {
    const q = formatTrafficQuota(this.session.subscribe)
    return {
      usedBytes: (this.session.subscribe?.u ?? 0) + (this.session.subscribe?.d ?? 0),
      totalBytes: this.session.subscribe?.transfer_enable ?? 0,
      usedLabel: q.usedLabel,
      totalLabel: q.totalLabel,
      percent: q.percent
    }
  }

  private pickDefaultGroup(groups: ProxyGroup[]): string {
    return pickPrimarySelectGroup(groups)?.name ?? groups[0]?.name ?? ''
  }

  private markSelection(groupName: string, nodeName: string): void {
    this.activeGroup = groupName
    this.selectedNode = nodeName
    appStore.set('selectedGroup', groupName)
    appStore.set('selectedNode', nodeName)
    this.groups = this.groups.map((g) => ({
      ...g,
      now: g.name === groupName ? nodeName : g.now,
      nodes: g.nodes.map((n) => ({ ...n, selected: g.name === groupName && n.name === nodeName }))
    }))
    const group = this.groups.find((g) => g.name === groupName)
    this.nodes = group?.nodes ?? this.nodes.map((n) => ({ ...n, selected: n.name === nodeName }))
  }

  private ensureDefaultSelection(groups: ProxyGroup[]): void {
    if (groups.length === 0) {
      this.nodes = []
      this.activeGroup = ''
      this.selectedNode = ''
      return
    }

    const savedGroup = appStore.get('selectedGroup')
    const savedNode = appStore.get('selectedNode')
    let group =
      groups.find((g) => g.name === savedGroup && g.nodes.length > 0) ??
      pickPrimarySelectGroup(groups) ??
      groups[0]

    let node = group?.nodes.find((n) => n.name === savedNode)
    if (!node) node = group?.nodes[0]

    if (group && node) {
      this.markSelection(group.name, node.name)
    }
  }

  private applyProxyState(
    groups: ProxyGroup[],
    source: ProxyState['source'],
    groupName?: string
  ): void {
    this.groups = groups
    this.proxySource = source
    if (groups.length === 0) {
      this.nodes = []
      this.activeGroup = ''
      this.selectedNode = ''
      return
    }

    const savedGroup = groupName ?? appStore.get('selectedGroup')
    const active =
      savedGroup && groups.some((g) => g.name === savedGroup)
        ? savedGroup
        : this.pickDefaultGroup(groups)
    this.activeGroup = active
    this.ensureDefaultSelection(groups)
    this.syncDelaysToGroups()
  }

  getBootstrapStatus(): BootstrapStatus {
    return {
      configLoaded: Boolean(configService.baseUrl && !this.session.error),
      error: this.session.error ?? configService.lastError,
      fallbackAvailable: configService.hasFallbackProxies(),
      fallbackRunning: fallbackProxyService.isRunning,
      apiNeedsProxy: configService.apiNeedsProxy,
      proxyUrl: configService.activeProxyUrl,
      apiBaseUrl: configService.baseUrl ?? this.session.apiBaseUrl ?? null
    }
  }

  async startBootstrapProxy(): Promise<BootstrapStatus> {
    const links = configService.getFallbackLinks()
    if (links.length === 0) {
      throw new Error('未配置连接代理，请在远程配置 fallback_proxies 中填写节点链接')
    }

    const started = await fallbackProxyService.start(links)
    if (!started) {
      throw new Error('连接代理启动失败，请检查 fallback_proxies 节点是否有效')
    }

    try {
      const cfg = await configService.load({ useFallback: true })
      this.session.brandName = cfg.authentication
      this.session.apiBaseUrl = configService.baseUrl ?? undefined
      this.session.error = undefined
      this.panelType = cfg.panel_type === 'xboard' ? 'xboard' : 'v2board'
      if (configService.baseUrl) {
        this.bindApi(configService.baseUrl, this.panelType)
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '配置加载失败'
      this.session.error = configService.lastError ?? msg
    }

    this.emitSession()
    return this.getBootstrapStatus()
  }

  async stopBootstrapProxy(): Promise<BootstrapStatus> {
    await fallbackProxyService.stop()
    this.emitSession()
    return this.getBootstrapStatus()
  }

  async reloadRemoteConfig(): Promise<BootstrapStatus> {
    try {
      const cfg = await configService.load({ useFallback: fallbackProxyService.isRunning })
      this.session.brandName = cfg.authentication
      this.session.apiBaseUrl = configService.baseUrl ?? undefined
      this.session.error = undefined
      this.panelType = cfg.panel_type === 'xboard' ? 'xboard' : 'v2board'
      if (configService.baseUrl) {
        this.bindApi(configService.baseUrl, this.panelType)
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '配置加载失败'
      this.session.error = configService.lastError ?? msg
    }
    this.emitSession()
    return this.getBootstrapStatus()
  }

  async init(): Promise<void> {
    configService.restoreFromCache()
    if (configService.appConfig) {
      this.session.brandName = configService.appConfig.authentication
      this.session.apiBaseUrl = configService.baseUrl ?? undefined
    }
    try {
      const cfg = await configService.load()
      this.session.brandName = cfg.authentication
      this.session.apiBaseUrl = configService.baseUrl ?? undefined
      this.session.error = undefined
      this.panelType = this.resolvePanelType(cfg)
      this.bindApi(configService.baseUrl!, this.panelType, false)
      appStore.set('apiBaseUrl', '')
      console.info('[panel] remote config loaded (encrypted OSS → decrypt OK), api:', configService.baseUrl)
    } catch (e) {
      const msg = e instanceof Error ? e.message : '配置加载失败'
      this.session.error = configService.lastError ?? msg
      console.warn('[panel] config load failed:', this.session.error)

      if (!this.bindApiFromCachedConfig()) {
        const savedUrl = appStore.get('apiBaseUrl')
        if (savedUrl?.trim()) {
          console.warn('[panel] fallback to saved manual apiBaseUrl:', savedUrl)
          this.bindApi(savedUrl, undefined, true)
        }
      }
    }

    await this.restorePersistedSession()
    if (!this.session.isLoggedIn) {
      this.emitSession()
    }
  }

  private async ensureApiReady(): Promise<void> {
    if (!this.api) {
      await this.init()
    }
    if (!this.api) {
      const hint = this.session.error ? `远程配置失败：${this.session.error}。` : ''
      throw new Error(`${hint}请尝试启动连接代理或重新加载配置后再试`)
    }
  }

  private async completeAuthSession(
    email: string,
    result: LoginResult
  ): Promise<{ session: PanelSession; proxyState: ProxyState }> {
    appStore.set('authData', result.authData)
    appStore.set('token', result.token)
    appStore.set('email', email)

    this.session = {
      ...this.session,
      isLoggedIn: true,
      authData: result.authData,
      email,
      error: undefined
    }

    const subscribe = await this.api!.getSubscribe()
    this.session.subscribe = subscribe
    await this.loadNodes()
    this.emitSession()
    this.emitProxyState()
    this.startSubscribeAutoRefresh()
    return { session: this.getSession(), proxyState: this.getProxyState() }
  }

  async login(
    email: string,
    password: string,
    apiBaseUrl?: string,
    rememberLogin = true
  ): Promise<{
    session: PanelSession
    proxyState: ProxyState
  }> {
    appStore.set('rememberLogin', rememberLogin)
    const manual = apiBaseUrl?.trim()
    if (manual) {
      const url = normalizeApiUrl(manual)
      const fromConfig = configService.baseUrl ?? this.session.apiBaseUrl
      const isManualOverride = !fromConfig || normalizeApiUrl(fromConfig) !== url
      if (isManualOverride) {
        appStore.set('apiBaseUrl', url)
        this.bindApi(url, this.panelType, true)
      }
    } else {
      await this.ensureApiReady()
    }

    const result = await this.api!.login(email, password)
    return this.completeAuthSession(email, result)
  }

  async getGuestConfig(): Promise<GuestConfig> {
    await this.ensureApiReady()
    return this.api!.getGuestConfig()
  }

  async sendEmailVerify(email: string, isForgetPassword = false): Promise<void> {
    await this.ensureApiReady()
    await this.api!.sendEmailVerify(email, isForgetPassword)
  }

  async register(
    email: string,
    password: string,
    options?: { inviteCode?: string; emailCode?: string }
  ): Promise<{ session: PanelSession; proxyState: ProxyState }> {
    await this.ensureApiReady()
    appStore.set('rememberLogin', true)
    const result = await this.api!.register(email, password, options)
    return this.completeAuthSession(email, result)
  }

  async logout(): Promise<PanelSession> {
    this.stopSubscribeAutoRefresh()
    appStore.set('authData', '')
    appStore.set('token', '')
    appStore.set('email', '')
    appStore.set('selectedNode', '')
    appStore.set('selectedGroup', '')
    this.api?.setAuthData(null)
    this.session = {
      brandName: this.session.brandName,
      apiBaseUrl: this.session.apiBaseUrl,
      isLoggedIn: false
    }
    this.groups = []
    this.nodes = []
    this.activeGroup = ''
    this.selectedNode = ''
    this.proxySource = 'none'
    this.emitSession()
    return this.getSession()
  }

  async refreshSubscribe(importYaml = true): Promise<void> {
    if (!this.api || !this.session.isLoggedIn) return
    const subscribe = await this.api.getSubscribe()
    this.session.subscribe = subscribe

    if (!importYaml || !subscribe.subscribe_url) {
      this.emitSession()
      return
    }

    const yaml = await downloadSubscribeYaml(subscribe.subscribe_url)
    await applySubscribeConfig(yaml, appStore.get('proxyMode') || 'rule')
    vpnController.invalidateConfig()
    appStore.set('boundSubscribeUrl', subscribe.subscribe_url)

    if (vpnController.getStatus().running) {
      await vpnController.reconnect(this.getSelectedMap())
    }
    await this.loadNodes()
    this.emitSession()
  }

  /** 轻量同步账户/订阅（不重复拉 YAML），管理员改套餐后客户端可自动感知 */
  async syncAccount(): Promise<PanelSession> {
    if (!this.api || !this.session.isLoggedIn) return this.getSession()

    const prev = this.session.subscribe
    const wasBlocked =
      isSubscribeExpired(prev) || isTrafficExhausted(prev)

    try {
      const subscribe = await this.api.getSubscribe()
      this.session.subscribe = subscribe

      const recovered =
        wasBlocked &&
        !isSubscribeExpired(subscribe) &&
        !isTrafficExhausted(subscribe)

      if (recovered && subscribe.subscribe_url) {
        await this.refreshSubscribe(true)
        return this.getSession()
      }

      this.emitSession()
    } catch (e) {
      console.warn('[panel] syncAccount:', e)
    }

    return this.getSession()
  }

  async loadNodes(): Promise<ProxyNode[]> {
    if (!this.session.isLoggedIn) {
      this.groups = []
      this.nodes = []
      this.proxySource = 'none'
      return this.nodes
    }

    if (coreService.isReady() && vpnController.getStatus().running) {
      const raw = await coreService.invoke<Record<string, unknown>>(ActionMethod.getProxies)
      const catalog = buildProxyCatalogFromCore(raw ?? {})
      const groupNames = collectGroupNamesFromRaw(raw ?? {})
      const groups = normalizeProxyGroups(parseProxyGroups(raw ?? {}), catalog)
      if (groups.length > 0) {
        this.applyProxyState(groups, 'core', this.activeGroup || undefined)
        return this.nodes
      }
      this.nodes = parseProxyNodes(raw ?? {}).filter((n) =>
        isSelectableProxy(n.name, groupNames, catalog)
      )
      this.groups = []
      this.activeGroup = ''
      this.proxySource = 'core'
      return this.nodes
    }

    const yaml = await readSubscribeYaml()
    if (yaml) {
      const parsed = parseNodesFromYaml(yaml)
      if (parsed.groups.length > 0) {
        this.applyProxyState(parsed.groups, 'yaml', this.activeGroup || undefined)
      } else {
        this.groups = []
        this.nodes = parsed.nodes
        this.activeGroup = ''
        this.selectedNode = parsed.nodes[0]?.name ?? ''
        this.proxySource = 'yaml'
      }
      return this.nodes
    }

    this.groups = []
    this.nodes = []
    this.proxySource = 'none'
    return this.nodes
  }

  async setActiveGroup(groupName: string): Promise<ProxyState> {
    if (!this.groups.some((g) => g.name === groupName)) {
      throw new Error('代理组不存在')
    }
    const group = this.groups.find((g) => g.name === groupName)
    this.activeGroup = groupName
    this.nodes = group?.nodes ?? []
    this.syncDelaysToGroups()
    const current = group?.nodes.find((n) => n.selected)?.name ?? group?.nodes[0]?.name
    if (current) this.markSelection(groupName, current)
    return this.getProxyState()
  }

  async selectNode(nodeName: string, groupName?: string): Promise<ProxyState> {
    let targetGroup = groupName ?? this.activeGroup

    if (!targetGroup || !this.groups.some((g) => g.name === targetGroup)) {
      const byNode = this.groups.find((g) => g.nodes.some((n) => n.name === nodeName))
      targetGroup = byNode?.name ?? (this.groups.length > 0 ? this.pickDefaultGroup(this.groups) : '')
    }

    if (!targetGroup) {
      this.selectedNode = nodeName
      appStore.set('selectedNode', nodeName)
      this.nodes = this.nodes.map((n) => ({ ...n, selected: n.name === nodeName }))
      this.emitProxyState()
      return this.getProxyState()
    }

    this.markSelection(targetGroup, nodeName)

    const coreGroup =
      appStore.get('proxyMode') === 'global'
        ? (this.groups.find((g) => g.name.toUpperCase() === 'GLOBAL')?.name ?? 'GLOBAL')
        : targetGroup

    if (coreService.isReady() && vpnController.getStatus().running) {
      await coreService.invoke(
        ActionMethod.changeProxy,
        JSON.stringify({ 'group-name': coreGroup, 'proxy-name': nodeName })
      )
      await this.loadNodes()
    }

    this.emitProxyState()
    return this.getProxyState()
  }

  /** 连接成功后确保 Core 使用已选节点 */
  async applySelectionToCore(): Promise<void> {
    const map = this.getSelectedMap()
    const entry = Object.entries(map)[0]
    if (!entry || !coreService.isReady() || !vpnController.getStatus().running) return
    const [group, node] = entry
    await coreService.invoke(
      ActionMethod.changeProxy,
      JSON.stringify({ 'group-name': group, 'proxy-name': node })
    )
    await this.loadNodes()
  }

  async delayTest(groupName?: string): Promise<ProxyState> {
    return this.runDelayTest(groupName)
  }

  async delayTestNode(nodeName: string, groupName?: string): Promise<ProxyState> {
    return this.runDelayTest(groupName, [nodeName])
  }

  private resolveTestUrl(group?: ProxyGroup): string {
    return group?.testUrl?.trim() || DEFAULT_TEST_URL
  }

  private resolveDelayTargets(
    groupName?: string,
    nodeNames?: string[]
  ): { group: ProxyGroup | undefined; targets: ProxyNode[] } {
    const group = groupName
      ? this.groups.find((g) => g.name === groupName)
      : this.groups.find((g) => g.name === this.activeGroup) ?? this.groups[0]
    const targets = nodeNames?.length
      ? (group?.nodes.filter((n) => nodeNames.includes(n.name)) ?? [])
      : (group?.nodes ?? this.nodes)
    return { group, targets }
  }

  private async runDelayTest(groupName?: string, nodeNames?: string[]): Promise<ProxyState> {
    if (!this.session.isLoggedIn) {
      throw new Error('请先登录后再测速')
    }

    await vpnController.ensureConfigLoaded(this.getSelectedMap())

    const { group, targets } = this.resolveDelayTargets(groupName, nodeNames)
    if (targets.length === 0) throw new Error('没有可测速的节点')

    const testUrl = this.resolveTestUrl(group)
    const names = targets.map((n) => n.name)

    this.runtimeDelays = { ...(appStore.get('nodeDelays') ?? {}) }
    for (const name of names) delete this.runtimeDelays[name]
    this.syncDelaysToGroups()

    this.delayTestState = {
      running: true,
      done: 0,
      total: names.length,
      testingNodes: [...names]
    }
    this.emitProxyState()

    let emitTimer: ReturnType<typeof setTimeout> | null = null
    const scheduleProgressEmit = () => {
      if (emitTimer) return
      emitTimer = setTimeout(() => {
        emitTimer = null
        this.syncDelaysToGroups()
        this.emitProxyState()
      }, 120)
    }

    await testNodesInBatches(names, testUrl, (name, delay) => {
      if (this.runtimeDelays) this.runtimeDelays[name] = delay
      if (this.delayTestState) {
        this.delayTestState = {
          ...this.delayTestState,
          done: this.delayTestState.done + 1,
          testingNodes: this.delayTestState.testingNodes.filter((n) => n !== name)
        }
      }
      scheduleProgressEmit()
    })

    if (emitTimer) clearTimeout(emitTimer)
    appStore.set('nodeDelays', this.runtimeDelays ?? {})
    this.runtimeDelays = null

    this.delayTestState = undefined
    this.syncDelaysToGroups()
    this.emitProxyState()
    return this.getProxyState()
  }

  async getUserInfo(): Promise<UserInfo> {
    return this.ensureApi().getUserInfo()
  }

  isNoticeEnabled(): boolean {
    return configService.appConfig?.noticeEnabled === true
  }

  private pickPopupNotice(notices: UserNotice[]): UserNotice | null {
    let latest: UserNotice | null = null
    for (const notice of notices) {
      if (notice.show !== 1 || !notice.tags.includes(POPUP_NOTICE_TAG)) continue
      if (!latest || notice.updatedAt > latest.updatedAt || notice.id > latest.id) {
        latest = notice
      }
    }
    return latest
  }

  async fetchNotices(): Promise<UserNotice[]> {
    if (!this.session.isLoggedIn) return []
    try {
      return await this.ensureApi().getNotices()
    } catch {
      return []
    }
  }

  async getPopupNotice(force = false): Promise<UserNotice | null> {
    if (!this.session.isLoggedIn || !this.isNoticeEnabled()) return null

    const notices = await this.fetchNotices()
    const notice = this.pickPopupNotice(notices)
    if (!notice) return null

    const times = appStore.get('lastPopupTimes') || {}
    const last = times[String(notice.id)] ?? 0
    const now = Date.now()
    if (!force && last > 0 && now - last < POPUP_COOLDOWN_MS) return null

    appStore.set('lastPopupTimes', { ...times, [String(notice.id)]: now })
    return notice
  }

  async getLatestNotice(): Promise<UserNotice | null> {
    const notices = await this.fetchNotices()
    if (notices.length === 0) return null
    return notices.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a))
  }

  async fetchPlans(): Promise<Plan[]> {
    return this.ensureApi().fetchPlans()
  }

  async fetchOrders(): Promise<Order[]> {
    return this.ensureApi().fetchOrders()
  }

  async verifyCoupon(code: string, planId: number): Promise<CouponResult> {
    return this.ensureApi().verifyCoupon(code, planId)
  }

  async createOrder(period: string, planId: number, couponCode?: string): Promise<Order> {
    const tradeNo = await this.ensureApi().saveOrder(period, planId, couponCode)
    return this.ensureApi().getOrderDetail(tradeNo)
  }

  async getPaymentMethods(): Promise<PaymentMethod[]> {
    return this.ensureApi().getPaymentMethods()
  }

  async checkoutOrder(tradeNo: string, method: string): Promise<CheckoutResult> {
    return this.ensureApi().checkoutOrder(tradeNo, method)
  }

  async checkOrderStatus(tradeNo: string): Promise<number> {
    return this.ensureApi().checkOrderStatus(tradeNo)
  }

  async cancelOrder(tradeNo: string): Promise<void> {
    await this.ensureApi().cancelOrder(tradeNo)
  }

  async completePayment(tradeNo: string): Promise<PanelSession> {
    const status = await this.checkOrderStatus(tradeNo)
    if (status === 3 || status === 4) {
      await this.refreshSubscribe(true)
      this.emitSession()
    }
    return this.getSession()
  }

  getPublicAppConfig(): PublicAppConfig {
    const cfg = configService.appConfig
    const apiBase = this.session.apiBaseUrl ?? configService.baseUrl ?? undefined
    const inviteLink = cfg?.inviteLink ?? ''
    const hostSource = cfg?.hostSource ?? ''
    return {
      brandName: cfg?.authentication ?? this.session.brandName ?? 'Proxy Desktop',
      inviteLink,
      hostSource,
      inviteLinkBase: resolveInviteLinkBase(inviteLink, hostSource, apiBase),
      customer: cfg?.customer ?? '',
      hasOnlineSupport: cfg?.hasOnlineSupport === true,
      logoUrl: cfg?.logoUrl ?? '',
      appDescription: cfg?.appDescription ?? '',
      updateUrl: cfg?.updateUrl ?? '',
      exchangeEnabled: (cfg?.exchange ?? 0) === 1,
      trafficDetailsEnabled: cfg?.trafficDetailsEnabled === true,
      onlineTicketEnabled: cfg?.onlineTicketEnabled === true,
      carousel: cfg?.carousel ?? []
    }
  }

  getSupportUrl(): string | null {
    const cfg = configService.appConfig
    if (!cfg?.hasOnlineSupport) return null
    const auth = appStore.get('authData')
    const token = appStore.get('token')
    return buildSupportUrl(
      cfg.chatType ?? 'none',
      cfg.chatLink ?? '',
      cfg.hostSource ?? '',
      this.session.isLoggedIn ? auth : undefined,
      this.session.isLoggedIn ? token : undefined
    )
  }

  async fetchInviteCodes(): Promise<InviteData> {
    return this.ensureApi().fetchInviteCodes()
  }

  async generateInviteCode(): Promise<void> {
    await this.ensureApi().generateInviteCode()
  }

  async getUserCommConfig(): Promise<UserCommConfig> {
    return this.ensureApi().getUserCommConfig()
  }

  async transferCommission(amountCents: number): Promise<void> {
    await this.ensureApi().transferCommission(amountCents)
    await this.refreshSubscribe(true)
    this.emitSession()
  }

  async withdrawCommission(method: string, account: string): Promise<void> {
    await this.ensureApi().withdrawCommission(method, account)
  }
}

export const panelController = new PanelController()
