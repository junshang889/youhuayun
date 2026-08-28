import type { AxiosRequestConfig } from 'axios'

/** 显式直连，忽略 HTTP_PROXY / HTTPS_PROXY 环境变量 */
export function axiosDirectConfig(): AxiosRequestConfig {
  return { proxy: false }
}

/** 读取终端代理（与 Flutter 走系统代理类似） */
export function axiosExtraConfig(): AxiosRequestConfig {
  const proxyUrl = process.env.HTTPS_PROXY || process.env.HTTP_PROXY
  if (!proxyUrl?.trim()) return axiosDirectConfig()

  try {
    const u = new URL(proxyUrl.trim())
    return {
      proxy: {
        host: u.hostname,
        port: parseInt(u.port || (u.protocol === 'https:' ? '443' : '80'), 10),
        protocol: u.protocol.replace(':', '')
      }
    }
  } catch {
    return axiosDirectConfig()
  }
}

/** 请求配置：先走代理，失败再直连（bootstrap / hosts 竞速用） */
export function axiosAttemptConfigs(): AxiosRequestConfig[] {
  const proxy = axiosExtraConfig()
  const direct = axiosDirectConfig()
  if (proxy.proxy === false) return [direct]
  return [proxy, direct]
}

export const DEFAULT_API_PREFIX = '/api/v1'

function normalizePrefix(raw?: string | null): string {
  const trimmed = raw?.trim()
  if (!trimmed) return DEFAULT_API_PREFIX
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return withSlash.replace(/\/+$/, '') || DEFAULT_API_PREFIX
}

function urlAlreadyHasApiBase(url: string, prefix: string): boolean {
  if (/\/api\/v\d+$/i.test(url)) return true
  const p = prefix.toLowerCase()
  return p.length > 0 && url.toLowerCase().endsWith(p)
}

/** 规范化面板 API 基址；apiPrefix 来自 OSS，未配置时使用 /api/v1 */
export function normalizeApiUrl(input: string, apiPrefix?: string | null): string {
  let u = input.trim()
  if (!u) return u
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`
  u = u.replace(/\/+$/, '')
  const prefix = normalizePrefix(apiPrefix)
  if (!urlAlreadyHasApiBase(u, prefix)) {
    u = `${u}${prefix}`
  }
  return u
}
