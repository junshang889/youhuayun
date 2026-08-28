export interface RegionInfo {
  code: string
  flag: string
  x: number
  y: number
}

const REGIONS: { pattern: RegExp; code: string; flag: string; x: number; y: number }[] = [
  { pattern: /美|us|美国|洛杉|纽约|芝加哥|西雅图|硅谷|凤凰城/i, code: 'USA', flag: '🇺🇸', x: 22, y: 44 },
  { pattern: /英|uk|伦敦|英国/i, code: 'UK', flag: '🇬🇧', x: 48, y: 36 },
  { pattern: /德|germany|法兰克福/i, code: 'DE', flag: '🇩🇪', x: 52, y: 38 },
  { pattern: /法|france|巴黎/i, code: 'FR', flag: '🇫🇷', x: 49, y: 40 },
  { pattern: /日|jp|japan|东京|大阪/i, code: 'JP', flag: '🇯🇵', x: 86, y: 42 },
  { pattern: /韩|kr|korea|首尔/i, code: 'KR', flag: '🇰🇷', x: 84, y: 40 },
  { pattern: /港|hk|香港/i, code: 'HK', flag: '🇭🇰', x: 81, y: 47 },
  { pattern: /台|tw|台湾|台北/i, code: 'TW', flag: '🇹🇼', x: 83, y: 46 },
  { pattern: /新加坡|sg|singapore/i, code: 'SG', flag: '🇸🇬', x: 78, y: 54 },
  { pattern: /澳|au|悉尼|墨尔本/i, code: 'AU', flag: '🇦🇺', x: 88, y: 68 },
  { pattern: /加|ca|加拿大|多伦多|温哥华/i, code: 'CA', flag: '🇨🇦', x: 18, y: 38 },
  { pattern: /俄|ru|russia/i, code: 'RU', flag: '🇷🇺', x: 68, y: 32 },
  { pattern: /印度|in|india|孟买/i, code: 'IN', flag: '🇮🇳', x: 72, y: 50 },
  { pattern: /泰|th|曼谷/i, code: 'TH', flag: '🇹🇭', x: 77, y: 52 },
  { pattern: /越|vn|越南/i, code: 'VN', flag: '🇻🇳', x: 79, y: 51 },
  { pattern: /迪拜|uae|阿联酋/i, code: 'AE', flag: '🇦🇪', x: 62, y: 48 },
  { pattern: /巴西|br|brazil/i, code: 'BR', flag: '🇧🇷', x: 32, y: 62 }
]

export function regionFromNode(name: string): RegionInfo {
  for (const r of REGIONS) {
    if (r.pattern.test(name)) {
      return { code: r.code, flag: r.flag, x: r.x, y: r.y }
    }
  }
  return { code: 'GLB', flag: '🌐', x: 50, y: 45 }
}

export function flagEmoji(name: string): string {
  return regionFromNode(name).flag
}

/** 连接页/节点选择器用的简短标签 */
export function shortNodeRegionLabel(nodeName: string): string {
  const trimmed = nodeName.trim()
  if (!trimmed) return '自动选择'
  for (const r of REGIONS) {
    if (r.pattern.test(trimmed)) {
      const labels: Record<string, string> = {
        HK: '香港',
        TW: '台湾',
        JP: '日本',
        KR: '韩国',
        SG: '新加坡',
        USA: '美国',
        UK: '英国',
        DE: '德国',
        FR: '法国',
        AU: '澳大利亚',
        CA: '加拿大'
      }
      return labels[r.code] ?? trimmed.slice(0, 8)
    }
  }
  return trimmed.length > 14 ? `${trimmed.slice(0, 12)}…` : trimmed
}
