import type { TunStatus } from '@shared/types/electron-api'
import { ActionMethod } from '@shared/types/action'
import { coreService } from '../services/core-service'
import { ensureDefaultConfig, ensureRuntimeConfig, readMixedPortFromConfig } from '../utils/default-config'
import { copyGeoAssets, ensureGeoAssets, ensureHomeDir } from '../utils/init-geo'
import { disableSystemProxy, enableSystemProxy } from '../utils/system-proxy'
import { patchConfigMode } from '../utils/config-mode'
import { buildTunUpdatePayload, patchConfigTun } from '../utils/config-tun'
import { authorizeTunAdmin as authorizeMacTunAdmin } from '../utils/mac-helper'
import { authorizeTunAdmin, checkHelperRunning } from '../utils/windows-helper'
import { appStore } from '../services/store'
const DEFAULT_TEST_URL = 'https://www.gstatic.com/generate_204'

export interface VpnStatus {
  coreReady: boolean
  running: boolean
  message: string
}

class VpnController {
  private coreReady = false
  private configLoaded = false
  private running = false
  private message = '未初始化'

  /** 订阅更新后需重新加载 Core 配置 */
  invalidateConfig(): void {
    this.configLoaded = false
  }

  private async prepareConfigFiles(): Promise<void> {
    const homeDir = await ensureHomeDir()
    await ensureGeoAssets(homeDir)
    await ensureDefaultConfig()
    await ensureRuntimeConfig()
    await patchConfigMode(this.getProxyMode())
    await patchConfigTun(this.getEffectiveTunMode())
  }

  /** 将 config.yaml 载入 Core（不启动监听），供测速与 Flutter setupClashConfig 对齐 */
  async ensureConfigLoaded(selectedMap: Record<string, string> = {}): Promise<void> {
    if (!this.coreReady) await this.initCore()
    if (this.configLoaded) return

    await this.prepareConfigFiles()
    const setupErr = await coreService.invoke<string>(
      ActionMethod.setupConfig,
      JSON.stringify({
        'selected-map': selectedMap,
        'test-url': DEFAULT_TEST_URL
      }),
      120_000
    )
    if (setupErr && setupErr.trim().length > 0) {
      throw new Error(`配置失败: ${setupErr}`)
    }
    this.configLoaded = true
  }

  getStatus(): VpnStatus {
    return {
      coreReady: this.coreReady,
      running: this.running,
      message: this.message
    }
  }

  async initCore(): Promise<void> {
    if (this.coreReady) return

    let lastError: unknown
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        this.message = attempt === 0 ? '正在启动 Core…' : '正在重试启动 Core…'
        if (attempt > 0) {
          await coreService.restart()
        } else {
          await coreService.start()
        }
        const homeDir = await ensureHomeDir()
        await copyGeoAssets(homeDir)
        await ensureDefaultConfig()

        await coreService.invoke(
          ActionMethod.initClash,
          JSON.stringify({ 'home-dir': homeDir, version: 1 }),
          60_000
        )

        this.coreReady = true
        this.message = 'Core 已就绪，点击连接'
        return
      } catch (err) {
        lastError = err
        this.coreReady = false
        console.warn('[initCore]', err)
      }
    }

    const detail = lastError instanceof Error ? lastError.message : String(lastError)
    this.message = `Core 启动失败: ${detail}`
    throw lastError instanceof Error ? lastError : new Error(detail)
  }

  async connect(selectedMap: Record<string, string> = {}): Promise<void> {
    const { fallbackProxyService } = await import('../services/fallback-proxy-service')
    if (fallbackProxyService.isRunning) {
      await fallbackProxyService.stop()
      this.configLoaded = false
    }

    this.configLoaded = false
    await this.ensureConfigLoaded(selectedMap)

    this.message = '正在连接…'

    const ok = await coreService.invoke<boolean>(ActionMethod.startListener)
    if (!ok) {
      this.message = '启动监听失败'
      throw new Error(this.message)
    }

    await coreService.invoke(ActionMethod.updateConfig, JSON.stringify({ mode: this.getProxyMode() }))

    try {
      if (!this.getEffectiveTunMode()) {
        enableSystemProxy(readMixedPortFromConfig())
      }
    } catch (err) {
      await coreService.invoke<boolean>(ActionMethod.stopListener).catch(() => {})
      const detail = err instanceof Error ? err.message : String(err)
      this.message = `系统代理设置失败: ${detail}`
      throw new Error(this.message)
    }

    this.running = true
    const nodeName = Object.values(selectedMap)[0]
    this.message = nodeName ? `已连接 · ${nodeName}` : '已连接'
  }

  async disconnect(): Promise<void> {
    if (!this.coreReady) return

    if (!appStore.get('keepProxy')) {
      disableSystemProxy()
    }
    await coreService.invoke<boolean>(ActionMethod.stopListener)
    this.running = false
    this.message = '已断开'
  }

  async reconnect(selectedMap: Record<string, string> = {}): Promise<void> {
    const was = this.running
    if (was) await this.disconnect()
    if (was) await this.connect(selectedMap)
  }

  async toggle(selectedMap: Record<string, string> = {}): Promise<VpnStatus> {
    if (this.running) await this.disconnect()
    else await this.connect(selectedMap)
    return this.getStatus()
  }

  async getTraffic(): Promise<{ up: number; down: number }> {
    if (!this.running) return { up: 0, down: 0 }
    const raw = await coreService.invoke<string | { up: number; down: number }>(
      ActionMethod.getTraffic,
      false
    )
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw) as { up: number; down: number }
      } catch {
        return { up: 0, down: 0 }
      }
    }
    return raw ?? { up: 0, down: 0 }
  }

  getTunMode(): boolean {
    return appStore.get('tunEnabled') === true
  }

  private needsPrivilegedTun(): boolean {
    return process.platform === 'win32' || process.platform === 'darwin'
  }

  getEffectiveTunMode(): boolean {
    const enabled = this.getTunMode()
    if (this.needsPrivilegedTun()) {
      return enabled && appStore.get('realTunEnabled') === true
    }
    return enabled
  }

  async checkTunAdminReady(): Promise<boolean> {
    if (process.platform === 'win32') return checkHelperRunning()
    if (process.platform === 'darwin') return appStore.get('realTunEnabled') === true
    return true
  }

  async getTunStatus(): Promise<TunStatus> {
    const enabled = this.getTunMode()
    const adminReady = await this.checkTunAdminReady()
    const privilegedReady = !this.needsPrivilegedTun() || appStore.get('realTunEnabled') === true
    return {
      enabled,
      adminReady,
      active: enabled && privilegedReady
    }
  }

  async setTunMode(enabled: boolean): Promise<void> {
    if (enabled && process.platform === 'win32') {
      await authorizeTunAdmin()
      appStore.set('realTunEnabled', true)
      if (this.coreReady) {
        await this.restartCoreAfterTunAuth()
      }
    } else if (enabled && process.platform === 'darwin') {
      await authorizeMacTunAdmin()
      appStore.set('realTunEnabled', true)
      if (this.coreReady) {
        await this.restartCoreAfterTunAuth()
      }
    } else if (!enabled) {
      const hadPrivilege = appStore.get('realTunEnabled') === true
      appStore.set('realTunEnabled', false)
      if (hadPrivilege && this.coreReady && process.platform === 'darwin') {
        await this.restartCoreAfterTunAuth()
      }
    }

    appStore.set('tunEnabled', enabled)
    const effective = this.getEffectiveTunMode()
    await patchConfigTun(effective)

    if (this.coreReady && this.running) {
      const err = await coreService.invoke<string>(
        ActionMethod.updateConfig,
        JSON.stringify(buildTunUpdatePayload(effective))
      )
      if (err && err.trim()) {
        throw new Error(err)
      }
      try {
        if (effective) {
          disableSystemProxy()
        } else {
          enableSystemProxy(readMixedPortFromConfig())
        }
      } catch {
        /* 系统代理切换失败不阻断 TUN 状态 */
      }
    }
  }

  private async restartCoreAfterTunAuth(): Promise<void> {
    const wasRunning = this.running
    if (wasRunning) await this.disconnect()
    await coreService.restart()
    this.configLoaded = false
    const homeDir = await ensureHomeDir()
    await coreService.invoke(
      ActionMethod.initClash,
      JSON.stringify({ 'home-dir': homeDir, version: 1 }),
      60_000
    )
    if (wasRunning) {
      throw new Error('TUN 模式已启用，请重新点击「启动连接」')
    }
  }

  getProxyMode(): 'rule' | 'global' {
    return appStore.get('proxyMode') || 'rule'
  }

  async setProxyMode(mode: 'rule' | 'global'): Promise<void> {
    appStore.set('proxyMode', mode)
    await patchConfigMode(mode)
    if (this.coreReady && this.running) {
      await coreService.invoke(ActionMethod.updateConfig, JSON.stringify({ mode }))
    }
  }

  async shutdown(): Promise<void> {
    if (this.running) await this.disconnect()
    if (this.coreReady) await coreService.shutdown()
    this.coreReady = false
    this.configLoaded = false
    this.message = '未初始化'
  }
}

export const vpnController = new VpnController()
