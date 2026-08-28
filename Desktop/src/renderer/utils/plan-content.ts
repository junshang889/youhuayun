/** 解析 v2board 套餐 content 字段（HTML / JSON）为纯文本特性列表 */

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

export function parsePlanContent(content: string): string[] {
  const raw = content?.trim()
  if (!raw) return []

  try {
    const arr = JSON.parse(raw)
    if (Array.isArray(arr)) {
      return arr.map((item) => stripTags(String(item))).filter(Boolean)
    }
  } catch {
    /* html */
  }

  const liItems = [...raw.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
  if (liItems.length > 0) {
    return liItems.map((m) => stripTags(m[1]!)).filter(Boolean)
  }

  const normalized = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')

  return decodeHtmlEntities(normalized)
    .split(/\n|•/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 0 && s !== '✓')
}

/** 公告 HTML 转安全展示用 HTML（移除 script） */
export function sanitizeNoticeHtml(content: string): string {
  return content
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
}

export function noticePlainPreview(content: string, maxLen = 80): string {
  const text = stripTags(content)
  if (text.length <= maxLen) return text
  return `${text.slice(0, maxLen)}…`
}
