import fs from 'node:fs'
import path from 'node:path'
import axios from 'axios'
import { app } from 'electron'
import type { AppConfig, CarouselItem } from '@shared/types/panel'
import { normalizeAndDedupeApiHosts } from '../utils/api-host-utils'
import { normalizeApiUrl } from '../utils/http'
import { axiosRouteConfigs, setHttpRouteProxy } from '../utils/http-route'
import { decryptConfigData } from './config-crypto'
import { resolveApiHostsFromDnsTxt } from './dns-txt-service'
import { fallbackProxyService } from './fallback-proxy-service'

interface BootstrapSource {
  url: string
  encryption_key?: string
}

interface BootstrapFile {
  sources?: BootstrapSource[]
  fallback_proxies?: string[]
}

const SUPPORTED_FALLBACK_SCHEMES = new Set([
  'vless',
  'vmess',
  'ss',
  'ssr',
  'trojan',
  'hysteria',
  'hysteria2',
  'hy2',
  'tuic',
  'socks5',
  'http',
  'https'
])

function configDir(): string {
  const dev = path.join(app.getAppPath(), 'resources', 'config')
  if (fs.existsSync(dev)) return dev
  return path.join(process.resourcesPath, 'config')
}

function bootstrapPath(): string {
  return path.join(configDir(), 'bootstrap.json')
}

function localAppConfigPath(): string {
  return path.join(configDir(), 'app-config.json')
}

function configCachePath(): string {
  return path.join(app.getPath('userData'), 'remote-config-cache.json')
}

interface ConfigCachePayload {
  config: AppConfig
  apiBaseUrl: string
  effectiveHosts: string[]
  savedAt: number
}

function parseStringList(raw: unknown): string[] {
  if (raw == null) return []
  const values = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : []
  return values
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
}

function isSupportedFallbackLink(link: string): boolean {
  try {
    const uri = new URL(link)
    const scheme = uri.protocol.replace(':', '').toLowerCase()
    if (!SUPPORTED_FALLBACK_SCHEMES.has(scheme)) return false
    return uri.hostname.trim().length > 0 || uri.pathname.trim().length > 0
  } catch {
    return false
  }
}

function parseFallbackProxies(raw: unknown): string[] {
  const links = parseStringList(raw)
  const seen = new Set<string>()
  const result: string[] = []
  for (const link of links) {
    if (link.length > 2048 || !isSupportedFallbackLink(link) || seen.has(link)) continue
    seen.add(link)
    result.push(link)
    if (result.length >= 30) break
  }
  return result
}

function parseCarousel(raw: unknown): CarouselItem[] {
  if (!Array.isArray(raw)) return []
  const result: CarouselItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const map = item as Record<string, unknown>
    const imageUrl = String(map.Carouselimages ?? map.imageUrl ?? '').trim()
    if (imageUrl) result.push({ imageUrl })
  }
  return result
}

function parseApiPrefix(json: Record<string, unknown>): string | undefined {
  const raw = String(json.api_prefix ?? json.apiPrefix ?? json.API_PREFIX ?? '').trim()
  return raw || undefined
}

function parseAppConfig(json: Record<string, unknown>): AppConfig {
  const hosts = parseStringList(json.hosts)
  const chatType = String(json.chatType ?? json.chat_type ?? 'none').trim().toLowerCase()
  const chatLink = String(json.chatLink ?? json.chat_link ?? '').trim()
  const hasOnlineSupport = chatType !== 'none' && chatLink.length > 0
  return {
    authentication: String(json.Authentication ?? json.authentication ?? 'Proxy Desktop'),
    hosts,
    apiPrefix: parseApiPrefix(json),
    panel_type: String(json.panel_type ?? 'v2board'),
    noticeEnabled: Number(json.notice ?? 0) === 1,
    hostSource: String(json.host_source ?? '').trim(),
    customer: String(json.Customer ?? json.customer ?? '').trim(),
    chatType,
    chatLink,
    inviteLink: String(json.InviteLink ?? json.invite_link ?? '').trim(),
    hasOnlineSupport,
    fallbackProxies: parseFallbackProxies(json.fallback_proxies ?? json.fallbackProxies),
    logoUrl: String(json.logo ?? json.logo_url ?? '').trim(),
    appDescription: String(json.description ?? '').trim(),
    updateUrl: String(json.UpdateUrl ?? json.update_url ?? '').trim(),
    exchange: Number(json.exchange ?? 0) || 0,
    trafficDetailsEnabled: Number(json.TrafficDetails ?? 0) === 1,
    onlineTicketEnabled: Number(json.OnlineTicket ?? 0) === 1,
    dnsTxtDomains: parseStringList(json.dns_txt_domains ?? json.dnsTxtDomains),
    carousel: parseCarousel(json.Carousel ?? json.carousel),
    campusHosts: parseStringList(json.campusHosts),
    preferEncrypt: json.prefer_encrypt === true
  }
}

function parseRemoteBody(body: string, key?: string, sourceUrl?: string): Record<string, unknown> {
  const trimmed = body.trim()
  if (!trimmed) throw new Error('远程配置为空')

  const keyTrimmed = key?.trim()
  if (keyTrimmed) {
    const decrypted = decryptConfigData(trimmed, keyTrimmed)
    if (decrypted) {
      console.info(`[config] AES-256-GCM 解密成功${sourceUrl ? `: ${sourceUrl}` : ''}`)
      return decrypted
    }
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      throw new Error('远程配置为明文 JSON，但 bootstrap 已配置 encryption_key，请上传 AES 密文')
    }
    throw new Error('远程配置解密失败，请检查 encryption_key 或 OSS 密文是否最新')
  }

  try {
    return JSON.parse(trimmed) as Record<string, unknown>
  } catch {
    throw new Error('远程配置不是有效 JSON（无密钥时无法解密）')
  }
}

export class ConfigService {
  private config: AppConfig | null = null
  private apiBaseUrl: string | null = null
  private bootstrapFallbackProxies: string[] = []
  lastError: string | null = null
  apiNeedsProxy = false
  activeProxyUrl: string | null = null

  get appConfig(): AppConfig | null {
    return this.config
  }

  get baseUrl(): string | null {
    return this.apiBaseUrl
  }

  get apiPrefix(): string | undefined {
    return this.config?.apiPrefix
  }

  /** 启动时从本地缓存恢复 UI/hosts，避免打包后 OSS 短暂不可用时配置丢失 */
  restoreFromCache(): boolean {
    try {
      const file = configCachePath()
      if (!fs.existsSync(file)) return false
      const payload = JSON.parse(fs.readFileSync(file, 'utf8')) as ConfigCachePayload
      if (!payload?.config?.authentication || !payload.apiBaseUrl?.trim()) return false
      this.config = payload.config
      this.apiBaseUrl = payload.apiBaseUrl
      console.info('[config] 已从本地缓存恢复远程配置')
      return true
    } catch (e) {
      console.warn('[config] 读取配置缓存失败:', e instanceof Error ? e.message : e)
      return false
    }
  }

  private saveConfigCache(cfg: AppConfig, apiBaseUrl: string, effectiveHosts: string[]): void {
    try {
      const payload: ConfigCachePayload = {
        config: cfg,
        apiBaseUrl,
        effectiveHosts,
        savedAt: Date.now()
      }
      fs.writeFileSync(configCachePath(), JSON.stringify(payload), 'utf8')
    } catch (e) {
      console.warn('[config] 写入配置缓存失败:', e instanceof Error ? e.message : e)
    }
  }

  getFallbackLinks(): string[] {
    const fromConfig = this.config?.fallbackProxies ?? []
    if (fromConfig.length > 0) return fromConfig
    return this.bootstrapFallbackProxies
  }

  hasFallbackProxies(): boolean {
    return this.getFallbackLinks().length > 0
  }

  readBootstrapFallbackProxies(): string[] {
    try {
      const file = bootstrapPath()
      if (!fs.existsSync(file)) return []
      const bootstrap = JSON.parse(fs.readFileSync(file, 'utf8')) as BootstrapFile
      return parseFallbackProxies(bootstrap.fallback_proxies)
    } catch {
      return []
    }
  }

  async resolveEffectiveHosts(cfg: AppConfig): Promise<string[]> {
    const baseHosts = normalizeAndDedupeApiHosts(cfg.hosts)
    if ((cfg.dnsTxtDomains?.length ?? 0) === 0) {
      return baseHosts
    }
    const txtHosts = await resolveApiHostsFromDnsTxt(cfg.dnsTxtDomains ?? [])
    if (txtHosts.length === 0) return baseHosts
    return normalizeAndDedupeApiHosts([...txtHosts, ...baseHosts])
  }

  async load(options?: { useFallback?: boolean }): Promise<AppConfig> {
    this.lastError = null
    this.bootstrapFallbackProxies = this.readBootstrapFallbackProxies()
    const errors: string[] = []

    const localPath = localAppConfigPath()
    if (fs.existsSync(localPath)) {
      try {
        const json = JSON.parse(fs.readFileSync(localPath, 'utf8')) as Record<string, unknown>
        return await this.applyConfigRoute(parseAppConfig(json), options?.useFallback === true)
      } catch (e) {
        errors.push(`本地 app-config.json: ${e instanceof Error ? e.message : e}`)
      }
    }

    const file = bootstrapPath()
    if (fs.existsSync(file)) {
      const bootstrap = JSON.parse(fs.readFileSync(file, 'utf8')) as BootstrapFile
      for (const source of bootstrap.sources ?? []) {
        try {
          const json = await this.fetchRemoteSource(source, options?.useFallback === true)
          return await this.applyConfigRoute(parseAppConfig(json), options?.useFallback === true)
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e)
          errors.push(`${source.url}: ${msg}`)
        }
      }
    } else {
      errors.push(`缺少 ${file}`)
    }

    this.lastError = errors.join('；') || '无法加载配置'
    throw new Error(this.lastError)
  }

  private async fetchRemoteSource(
    source: BootstrapSource,
    useFallback: boolean
  ): Promise<Record<string, unknown>> {
    const opts = {
      timeout: 20_000,
      responseType: 'arraybuffer' as const,
      validateStatus: (s: number) => s >= 200 && s < 300
    }

    let lastErr: unknown
    for (const extra of axiosRouteConfigs(useFallback ? fallbackProxyService.proxyUrl : null)) {
      try {
        const res = await axios.get<ArrayBuffer>(source.url, { ...opts, ...extra })
        const text = Buffer.from(res.data).toString('utf8')
        return parseRemoteBody(text, source.encryption_key?.trim(), source.url)
      } catch (e) {
        lastErr = e
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
  }

  private async applyConfigRoute(cfg: AppConfig, useFallback: boolean): Promise<AppConfig> {
    this.config = cfg
    const effectiveHosts = await this.resolveEffectiveHosts(cfg)

    const direct = await this.raceApiHosts(effectiveHosts, null)
    if (direct) {
      this.apiBaseUrl = direct
      this.apiNeedsProxy = false
      this.activeProxyUrl = null
      setHttpRouteProxy(null)
      this.saveConfigCache(cfg, direct, effectiveHosts)
      return cfg
    }

    const links = cfg.fallbackProxies?.length ? cfg.fallbackProxies : this.bootstrapFallbackProxies
    if (useFallback && links.length > 0) {
      const started = await fallbackProxyService.start(links)
      if (started) {
        const proxyUrl = fallbackProxyService.proxyUrl
        setHttpRouteProxy(proxyUrl)
        const viaProxy = await this.raceApiHosts(effectiveHosts, proxyUrl)
        if (viaProxy) {
          this.apiBaseUrl = viaProxy
          this.apiNeedsProxy = true
          this.activeProxyUrl = proxyUrl
          this.saveConfigCache(cfg, viaProxy, effectiveHosts)
          return cfg
        }
      }
    }

    if (effectiveHosts.length === 0) throw new Error('AppConfig 无可用 hosts')
    this.apiBaseUrl = normalizeApiUrl(effectiveHosts[0]!, cfg.apiPrefix)
    this.apiNeedsProxy = Boolean(useFallback && fallbackProxyService.isRunning)
    this.activeProxyUrl = this.apiNeedsProxy ? fallbackProxyService.proxyUrl : null
    if (this.activeProxyUrl) setHttpRouteProxy(this.activeProxyUrl)
    this.saveConfigCache(cfg, this.apiBaseUrl, effectiveHosts)
    return cfg
  }

  setManualBaseUrl(url: string): void {
    this.apiBaseUrl = normalizeApiUrl(url, this.config?.apiPrefix)
  }

  createApiFromManual(url: string): string {
    const normalized = normalizeApiUrl(url, this.config?.apiPrefix)
    this.apiBaseUrl = normalized
    return normalized
  }

  private async raceApiHosts(hosts: string[], proxyUrl: string | null): Promise<string | null> {
    if (hosts.length === 0) return null
    const prefix = this.config?.apiPrefix
    for (const host of hosts) {
      const base = normalizeApiUrl(host, prefix)
      for (const extra of axiosRouteConfigs(proxyUrl)) {
        try {
          await axios.get(`${base}/guest/comm/config`, { timeout: 10_000, ...extra })
          return base
        } catch {
          /* try next */
        }
      }
    }
    return null
  }
}

export const configService = new ConfigService()
