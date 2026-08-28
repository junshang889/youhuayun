/** 与 Flutter ApiHostUtils 对齐 */
export function isValidApiHost(host: string): boolean {
  try {
    const uri = new URL(host.trim())
    const scheme = uri.protocol.replace(':', '').toLowerCase()
    return (scheme === 'http' || scheme === 'https') && uri.hostname.trim().length > 0
  } catch {
    return false
  }
}

export function normalizeAndDedupeApiHosts(hosts: Iterable<string>, maxCount?: number): string[] {
  const result: string[] = []
  const seen = new Set<string>()
  for (const raw of hosts) {
    const host = raw.trim()
    if (!host || !isValidApiHost(host) || seen.has(host)) continue
    seen.add(host)
    result.push(host)
    if (maxCount != null && result.length >= maxCount) break
  }
  return result
}
