/** 解析 fallback_proxies 分享链接为 Clash 节点（精简版，与 Flutter ProxyLinkParser 对齐常用格式） */

function uniqueName(base: string, used: Set<string>): string {
  let name = base.trim() || 'fallback'
  let i = 1
  while (used.has(name)) {
    name = `${base}-${i++}`
  }
  used.add(name)
  return name
}

function decodeBase64(input: string): string | null {
  try {
    return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
  } catch {
    return null
  }
}

function parseSocksUrl(raw: string): Record<string, unknown> | null {
  try {
    const u = new URL(raw)
    const port = parseInt(u.port, 10)
    if (!u.hostname || !Number.isFinite(port)) return null
    const node: Record<string, unknown> = {
      name: u.hash ? decodeURIComponent(u.hash.slice(1)) : u.hostname,
      type: 'socks5',
      server: u.hostname,
      port
    }
    if (u.username) node.username = decodeURIComponent(u.username)
    if (u.password) node.password = decodeURIComponent(u.password)
    return node
  } catch {
    return null
  }
}

function parseHttpProxyUrl(raw: string): Record<string, unknown> | null {
  try {
    const u = new URL(raw)
    if (!/^https?$/.test(u.protocol.replace(':', ''))) return null
    const port = parseInt(u.port, 10) || (u.protocol === 'https:' ? 443 : 80)
    const node: Record<string, unknown> = {
      name: u.hostname,
      type: 'http',
      server: u.hostname,
      port
    }
    if (u.username) node.username = decodeURIComponent(u.username)
    if (u.password) node.password = decodeURIComponent(u.password)
    if (u.protocol === 'https:') node.tls = true
    return node
  } catch {
    return null
  }
}

function parseShadowsocks(raw: string): Record<string, unknown> | null {
  const body = raw.slice('ss://'.length)
  const hashIdx = body.indexOf('#')
  const name = hashIdx >= 0 ? decodeURIComponent(body.slice(hashIdx + 1)) : ''
  const main = hashIdx >= 0 ? body.slice(0, hashIdx) : body

  let method = ''
  let password = ''
  let server = ''
  let port = 0

  if (main.includes('@')) {
    const at = main.lastIndexOf('@')
    const userInfo = main.slice(0, at)
    const hostPart = main.slice(at + 1)
    const decoded = userInfo.includes(':') ? userInfo : decodeBase64(userInfo) ?? ''
    const colon = decoded.indexOf(':')
    if (colon < 0) return null
    method = decoded.slice(0, colon)
    password = decoded.slice(colon + 1)
    const hostColon = hostPart.lastIndexOf(':')
    if (hostColon < 0) return null
    server = hostPart.slice(0, hostColon)
    port = parseInt(hostPart.slice(hostColon + 1), 10)
  } else {
    const decoded = decodeBase64(main)
    if (!decoded) return null
    const at = decoded.lastIndexOf('@')
    if (at < 0) return null
    const creds = decoded.slice(0, at)
    const hostPart = decoded.slice(at + 1)
    const colon = creds.indexOf(':')
    if (colon < 0) return null
    method = creds.slice(0, colon)
    password = creds.slice(colon + 1)
    const hostColon = hostPart.lastIndexOf(':')
    if (hostColon < 0) return null
    server = hostPart.slice(0, hostColon)
    port = parseInt(hostPart.slice(hostColon + 1), 10)
  }

  if (!method || !password || !server || !Number.isFinite(port)) return null
  return {
    name: name || server,
    type: 'ss',
    server,
    port,
    cipher: method,
    password
  }
}

function parseTrojan(raw: string): Record<string, unknown> | null {
  try {
    const u = new URL(raw)
    if (u.protocol.replace(':', '').toLowerCase() !== 'trojan') return null
    const port = parseInt(u.port, 10)
    if (!u.hostname || !Number.isFinite(port) || !u.password) return null
    return {
      name: u.hash ? decodeURIComponent(u.hash.slice(1)) : u.hostname,
      type: 'trojan',
      server: u.hostname,
      port,
      password: decodeURIComponent(u.password)
    }
  } catch {
    return null
  }
}

export function parseProxyLink(link: string): Record<string, unknown> | null {
  const raw = link.trim()
  if (!raw) return null
  const lower = raw.toLowerCase()
  if (lower.startsWith('socks5://') || lower.startsWith('socks://')) return parseSocksUrl(raw)
  if (lower.startsWith('http://') || lower.startsWith('https://')) return parseHttpProxyUrl(raw)
  if (lower.startsWith('ss://')) return parseShadowsocks(raw)
  if (lower.startsWith('trojan://')) return parseTrojan(raw)
  return null
}

export function parseProxyLinks(links: string[]): Record<string, unknown>[] {
  const used = new Set<string>()
  const result: Record<string, unknown>[] = []
  links.forEach((link, i) => {
    const proxy = parseProxyLink(link)
    if (!proxy) return
    const base = String(proxy.name ?? `fallback-${i + 1}`)
    proxy.name = uniqueName(base, used)
    result.push(proxy)
  })
  return result
}

function yamlQuote(v: unknown): string {
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  if (typeof v === 'number') return String(v)
  return JSON.stringify(String(v))
}

export function buildFallbackConfigYaml(proxies: Record<string, unknown>[], port: number): string {
  const lines: string[] = [
    `# Proxy Desktop — API 连接代理（临时）`,
    `mixed-port: ${port}`,
    `allow-lan: false`,
    `mode: rule`,
    `log-level: warning`,
    `ipv6: true`,
    `unified-delay: true`,
    `tcp-concurrent: true`,
    `tun:`,
    `  enable: false`,
    `dns:`,
    `  enable: true`,
    `  enhanced-mode: fake-ip`,
    `  fake-ip-range: 198.18.0.1/16`,
    `  nameserver:`,
    `    - https://dns.google/dns-query`,
    `    - https://cloudflare-dns.com/dns-query`,
    `  fallback:`,
    `    - https://dns.google/dns-query`,
    `  fallback-filter:`,
    `    geoip: true`,
    `    geoip-code: CN`,
    `proxies:`
  ]

  for (const proxy of proxies) {
    lines.push(`  - name: ${yamlQuote(proxy.name)}`)
    lines.push(`    type: ${yamlQuote(proxy.type)}`)
    for (const [key, value] of Object.entries(proxy)) {
      if (key === 'name' || key === 'type' || value == null || value === '') continue
      lines.push(`    ${key}: ${yamlQuote(value)}`)
    }
  }

  const names = proxies.map((p) => yamlQuote(p.name)).join(', ')
  lines.push(
    `proxy-groups:`,
    `  - name: FallbackAuto`,
    `    type: url-test`,
    `    proxies: [${names}]`,
    `    url: https://www.gstatic.com/generate_204`,
    `    interval: 300`,
    `    tolerance: 150`,
    `rules:`,
    `  - MATCH,FallbackAuto`
  )
  return lines.join('\n')
}
