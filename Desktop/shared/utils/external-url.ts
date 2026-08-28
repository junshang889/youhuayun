const PAYMENT_SCHEMES = new Set(['alipay', 'alipays', 'weixin', 'wxp'])

/** 规范化外链（补全 // 或裸域名） */
export function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed || trimmed.startsWith('#')) return ''

  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`
  }

  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && /[.]/.test(trimmed)) {
    return `https://${trimmed}`
  }

  return trimmed
}

/** 是否允许通过 shell.openExternal 打开 */
export function isAllowedExternalUrl(raw: string): boolean {
  const normalized = normalizeExternalUrl(raw)
  if (!normalized) return false

  try {
    const parsed = new URL(normalized)
    const scheme = parsed.protocol.replace(':', '').toLowerCase()
    if (scheme === 'http' || scheme === 'https') return true
    return PAYMENT_SCHEMES.has(scheme)
  } catch {
    return false
  }
}

/** 是否应作为应用内二维码展示（非 http 跳转链接） */
export function shouldTreatPaymentContentAsQr(raw: string): boolean {
  const trimmed = raw.trim()
  if (!trimmed) return false
  if (/^data:image\//i.test(trimmed)) return true

  try {
    const normalized = normalizeExternalUrl(trimmed)
    const parsed = new URL(normalized)
    const scheme = parsed.protocol.replace(':', '').toLowerCase()
    if (PAYMENT_SCHEMES.has(scheme)) return true
    return scheme !== 'http' && scheme !== 'https'
  } catch {
    // 非 URL 字符串（如微信 code_url 原文）按二维码内容处理
    return !/^https?:\/\//i.test(trimmed)
  }
}
