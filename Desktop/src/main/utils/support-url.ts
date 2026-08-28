function tryAddHttpsScheme(link: string): string | null {
  const lower = link.toLowerCase()
  const looksLikeDomain =
    link.includes('.') || lower.startsWith('localhost') || lower.startsWith('127.0.0.1')
  if (!looksLikeDomain) return null
  try {
    const uri = new URL(link)
    if (uri.protocol) return null
  } catch {
    /* continue */
  }
  try {
    const candidate = new URL(`https://${link}`)
    if (!candidate.hostname) return null
    return candidate.toString()
  } catch {
    return null
  }
}

export function normalizeChatLink(_chatType: string, rawLink: string): string {
  const link = rawLink.trim()
  if (!link) return ''
  return tryAddHttpsScheme(link) ?? link
}

export function isXiaoYinZhiSupportUrl(url: string): boolean {
  try {
    const path = new URL(url).pathname.toLowerCase()
    return path.includes('/embed') || path.includes('/chat')
  } catch {
    return false
  }
}

export interface SupportAutoLogin {
  authData: string
  userToken: string
  siteOrigin?: string
  siteId?: string
}

export function applyAutoLoginToUrl(baseUrl: string, login: SupportAutoLogin): string {
  if (!isXiaoYinZhiSupportUrl(baseUrl)) return baseUrl
  const uri = new URL(baseUrl)
  const params = new URLSearchParams({
    authData: login.authData,
    userToken: login.userToken
  })
  if (login.siteId) params.set('siteId', login.siteId)
  if (login.siteOrigin) params.set('siteOrigin', login.siteOrigin)
  uri.hash = params.toString()
  return uri.toString()
}

export function buildSupportUrl(
  chatType: string,
  chatLink: string,
  hostSource: string,
  authData?: string,
  token?: string
): string | null {
  if (chatType === 'none' || !chatLink.trim()) return null
  const normalized = normalizeChatLink(chatType, chatLink)
  if (!normalized) return null
  if (authData?.trim()) {
    return applyAutoLoginToUrl(normalized, {
      authData: authData.trim(),
      userToken: token?.trim() || authData.trim(),
      siteOrigin: hostSource.trim() || undefined,
      siteId: 'site_1'
    })
  }
  return normalized
}
