import type { AxiosRequestConfig } from 'axios'
import { SocksProxyAgent } from 'socks-proxy-agent'
import HttpsProxyAgent from 'https-proxy-agent'
import { axiosDirectConfig, axiosExtraConfig } from './http'

let activeProxyUrl: string | null = null

export function setHttpRouteProxy(url: string | null): void {
  activeProxyUrl = url?.trim() || null
}

export function getHttpRouteProxy(): string | null {
  return activeProxyUrl
}

export function buildAgentConfig(proxyUrl: string): AxiosRequestConfig {
  const url = proxyUrl.trim()
  if (!url) return axiosDirectConfig()

  if (/^socks/i.test(url)) {
    const agent = new SocksProxyAgent(url)
    return { proxy: false, httpAgent: agent, httpsAgent: agent }
  }

  const agent = new HttpsProxyAgent(url)
  return { proxy: false, httpAgent: agent, httpsAgent: agent }
}

/** 请求尝试顺序：指定代理 → 环境变量代理 → 直连 */
export function axiosRouteConfigs(preferredProxyUrl?: string | null): AxiosRequestConfig[] {
  const configs: AxiosRequestConfig[] = []
  const seen = new Set<string>()

  const push = (cfg: AxiosRequestConfig) => {
    const key = cfg.proxy === false && cfg.httpsAgent ? 'agent' : cfg.proxy === false ? 'direct' : 'proxy'
    if (seen.has(key)) return
    seen.add(key)
    configs.push(cfg)
  }

  const route = preferredProxyUrl?.trim() || activeProxyUrl
  if (route) push(buildAgentConfig(route))

  for (const cfg of [axiosExtraConfig(), axiosDirectConfig()]) {
    push(cfg)
  }

  return configs.length > 0 ? configs : [axiosDirectConfig()]
}
