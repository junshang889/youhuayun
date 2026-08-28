import axios from 'axios'
import { normalizeAndDedupeApiHosts } from '../utils/api-host-utils'

const DOH_ENDPOINTS = ['https://dns.alidns.com/resolve', 'https://doh.pub/dns-query']
const MAX_DOMAINS = 5
const MAX_HOSTS = 20
const RESOLVE_TIMEOUT_MS = 2000
const ENDPOINT_TIMEOUT_MS = 1200

type CacheEntry = { hosts: string[]; expiresAt: number }

const domainCache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<string[]>>()

function pruneExpired(): void {
  const now = Date.now()
  for (const [key, entry] of domainCache) {
    if (entry.expiresAt <= now) domainCache.delete(key)
  }
}

function cacheSuccess(domain: string, hosts: string[]): void {
  domainCache.set(domain, { hosts, expiresAt: Date.now() + 5 * 60_000 })
}

function cacheFailure(domain: string): void {
  domainCache.set(domain, { hosts: [], expiresAt: Date.now() + 45_000 })
}

function decodeTxtData(raw: string): string {
  const matches = [...raw.matchAll(/"((?:\\.|[^"\\])*)"/g)]
  if (matches.length > 0) {
    return matches
      .map((m) =>
        (m[1] ?? '')
          .replace(/\\"/g, '"')
          .replace(/\\'/g, "'")
          .replace(/\\\//g, '/')
          .replace(/\\\\/g, '\\')
      )
      .join('')
  }
  let text = raw.trim()
  if (text.length >= 2 && ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'")))) {
    text = text.slice(1, -1)
  }
  return text
}

function extractHostsFromPayload(payload: string): string[] {
  const tryJson = (): string[] => {
    try {
      const decoded = JSON.parse(payload) as Record<string, unknown>
      const h = decoded.h
      if (Array.isArray(h)) return h.filter((x): x is string => typeof x === 'string')
      if (typeof h === 'string' && h.trim()) return [h]
    } catch {
      /* ignore */
    }
    return []
  }

  const tryJsLike = (): string[] => {
    const raw = payload.trim()
    if (!(raw.startsWith('{') && raw.endsWith('}'))) return []
    try {
      const normalized = raw.replace(/^\{\s*h\s*:/, '{"h":').replace(/'/g, '"')
      const decoded = JSON.parse(normalized) as Record<string, unknown>
      const h = decoded.h
      if (Array.isArray(h)) return h.filter((x): x is string => typeof x === 'string')
      if (typeof h === 'string' && h.trim()) return [h]
    } catch {
      /* ignore */
    }
    return []
  }

  const tryRegex = (): string[] =>
    [...payload.matchAll(/https?:\/\/[^\s'"\\,\]}]+/gi)].map((m) => m[0]!).filter(Boolean)

  for (const fn of [tryJson, tryJsLike, tryRegex]) {
    const hosts = normalizeAndDedupeApiHosts(fn())
    if (hosts.length > 0) return hosts
  }
  return []
}

async function queryEndpoint(endpoint: string, domain: string): Promise<string[]> {
  const base = new URL(endpoint)
  base.searchParams.set('name', domain)
  base.searchParams.set('type', 'TXT')
  const res = await axios.get<Record<string, unknown>>(base.toString(), {
    timeout: ENDPOINT_TIMEOUT_MS,
    headers: { Accept: 'application/dns-json' },
    validateStatus: (s) => s >= 200 && s < 300
  })
  const answers = res.data.Answer
  if (!Array.isArray(answers)) return []
  const payloads: string[] = []
  for (const answer of answers) {
    if (!answer || typeof answer !== 'object') continue
    const item = answer as Record<string, unknown>
    if (typeof item.type === 'number' && item.type !== 16) continue
    const decoded = decodeTxtData(String(item.data ?? ''))
    if (decoded) payloads.push(decoded)
  }
  const hosts: string[] = []
  const seen = new Set<string>()
  for (const payload of payloads) {
    for (const host of extractHostsFromPayload(payload)) {
      if (seen.has(host)) continue
      seen.add(host)
      hosts.push(host)
      if (hosts.length >= MAX_HOSTS) return hosts
    }
  }
  return hosts
}

async function queryDomain(domain: string): Promise<string[]> {
  for (const endpoint of DOH_ENDPOINTS) {
    try {
      const hosts = await queryEndpoint(endpoint, domain)
      if (hosts.length > 0) {
        cacheSuccess(domain, hosts)
        return hosts
      }
    } catch {
      /* try next */
    }
  }
  cacheFailure(domain)
  return []
}

async function resolveSingleDomain(domain: string): Promise<string[]> {
  pruneExpired()
  const cached = domainCache.get(domain)
  if (cached && cached.expiresAt > Date.now()) return cached.hosts

  const pending = inflight.get(domain)
  if (pending) return pending

  const future = queryDomain(domain).finally(() => inflight.delete(domain))
  inflight.set(domain, future)
  return future
}

/** 通过 DNS TXT 记录解析 API hosts（与 Flutter DnsTxtService 对齐） */
export async function resolveApiHostsFromDnsTxt(dnsTxtDomains: string[]): Promise<string[]> {
  const domains: string[] = []
  const seen = new Set<string>()
  for (const raw of dnsTxtDomains) {
    const domain = raw.trim()
    if (!domain || seen.has(domain)) continue
    seen.add(domain)
    domains.push(domain)
    if (domains.length >= MAX_DOMAINS) break
  }
  if (domains.length === 0) return []

  const hosts: string[] = []
  const hostSeen = new Set<string>()
  const deadline = Date.now() + RESOLVE_TIMEOUT_MS

  await Promise.all(
    domains.map(async (domain) => {
      if (Date.now() >= deadline) return
      try {
        const resolved = await Promise.race([
          resolveSingleDomain(domain),
          new Promise<string[]>((resolve) => setTimeout(() => resolve([]), Math.max(0, deadline - Date.now())))
        ])
        for (const host of resolved) {
          if (hostSeen.has(host)) continue
          hostSeen.add(host)
          hosts.push(host)
          if (hosts.length >= MAX_HOSTS) break
        }
      } catch {
        /* ignore */
      }
    })
  )

  if (hosts.length > 0) return hosts

  pruneExpired()
  const now = Date.now()
  for (const domain of domains) {
    const cached = domainCache.get(domain)
    if (!cached || cached.expiresAt <= now) continue
    for (const host of cached.hosts) {
      if (hostSeen.has(host)) continue
      hostSeen.add(host)
      hosts.push(host)
      if (hosts.length >= MAX_HOSTS) return hosts
    }
  }
  return hosts
}
