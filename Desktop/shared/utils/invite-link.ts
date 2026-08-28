/** 从 host_source 或 API 地址推导站点根域名 */
export function deriveSiteOrigin(hostSource?: string, apiBaseUrl?: string): string {
  const host = hostSource?.trim()
  if (host) return host.replace(/\/+$/, '')

  const api = apiBaseUrl?.trim()
  if (!api) return ''

  try {
    const url = new URL(api)
    const path = url.pathname.replace(/\/api\/v\d+\/?$/i, '').replace(/\/api\/?$/i, '')
    const base = `${url.origin}${path === '/' ? '' : path}`
    return base.replace(/\/+$/, '')
  } catch {
    return ''
  }
}

/** 解析邀请链接前缀：优先 InviteLink，否则从站点地址推导 */
export function resolveInviteLinkBase(
  inviteLink?: string,
  hostSource?: string,
  apiBaseUrl?: string
): string {
  const configured = inviteLink?.trim()
  if (configured) return configured

  const origin = deriveSiteOrigin(hostSource, apiBaseUrl)
  if (!origin) return ''

  return `${origin}/#/register?code=`
}

/** 拼接完整邀请注册链接 */
export function buildInviteUrl(base: string, code: string): string {
  if (!base.trim() || !code.trim()) return ''
  const trimmed = base.trim().replace(/\/+$/, '')
  if (trimmed.includes('{code}')) return trimmed.replace(/\{code\}/g, code)
  if (
    trimmed.endsWith('=') ||
    trimmed.endsWith('/') ||
    trimmed.includes('?') ||
    trimmed.includes('&') ||
    trimmed.endsWith('-')
  ) {
    return `${trimmed}${code}`
  }
  return `${trimmed}/${code}`
}

export function buildInviteUrlFromConfig(
  code: string,
  inviteLink?: string,
  hostSource?: string,
  apiBaseUrl?: string
): string {
  const base = resolveInviteLinkBase(inviteLink, hostSource, apiBaseUrl)
  if (!base) return ''
  return buildInviteUrl(base, code)
}
