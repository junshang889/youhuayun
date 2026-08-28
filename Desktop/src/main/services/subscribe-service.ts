import fs from 'node:fs'
import axios from 'axios'
import { axiosAttemptConfigs } from '../utils/http'
import type { ProxyGroup, ProxyNode } from '@shared/types/panel'
import { getConfigFilePath, getProfilesDir } from '../utils/paths'
import { patchRuntimeConfigYaml } from '../utils/config-patch'

const GROUP_TYPES = new Set([
  'select',
  'selector',
  'url-test',
  'urltest',
  'fallback',
  'load-balance',
  'loadbalance',
  'relay',
  'direct',
  'reject',
  'compatible',
  'pass',
  'dns'
])

/** Clash 内置策略，与 Clients LandingProxyService.isBuiltinTarget 对齐 */
const BUILTIN_TARGETS = new Set([
  'direct',
  'reject',
  'reject-drop',
  'pass',
  'compatible',
  'global'
])

const SKIP_PROXY_NAMES = new Set(['DIRECT', 'REJECT', 'GLOBAL', 'PASS', 'COMPATIBLE', '自动选择', '故障转移'])

/** v2board 订阅常见的信息节点（非真实线路） */
const INFO_NODE_PATTERNS = [
  /剩余流量/i,
  /距离下次/i,
  /套餐到期/i,
  /网址/i,
  /禁止/i,
  /到期/i,
  /重置剩余/i,
  /traffic/i,
  /expire/i,
  /reset/i
]

/** 离线 YAML 无 catalog 时的节点名启发式 */
const SERVER_NODE_PATTERN =
  /[-–—]|jp|hk|us|sg|tw|kr|uk|de|fr|au|ca|vpn|节点|日本|香港|台湾|美国|新加坡|韩国|英国|迪拜|越南|印度|马来|泰国|菲律宾|\d{1,3}\.\d{1,3}|\d{2,4}(ms|mb|gb)?/i

function normalizeProxyType(type: string): string {
  return type.trim().toLowerCase().replace(/_/g, '-')
}

function isGroupProxyType(type: string): boolean {
  const normalized = normalizeProxyType(type)
  if (!normalized) return false
  if (GROUP_TYPES.has(normalized)) return true
  // Selector / URLTest 等 PascalCase
  return GROUP_TYPES.has(normalized.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase())
}

export function isBuiltinTargetName(name: string): boolean {
  return BUILTIN_TARGETS.has(name.trim().toLowerCase())
}

function isLikelyServerNodeName(name: string): boolean {
  const n = name.trim()
  if (!n || isBuiltinTargetName(n)) return false
  if (/pass(-|\s)?rule$/i.test(n) || /\bpass\b/i.test(n)) return false
  return SERVER_NODE_PATTERN.test(n)
}

function isGroupReference(name: string, groupNames: Set<string>): boolean {
  if (groupNames.has(name)) return true
  const lower = name.toLowerCase()
  for (const g of groupNames) {
    if (g.toLowerCase() === lower) return true
  }
  return false
}

export function collectGroupNamesFromRaw(raw: Record<string, unknown>): Set<string> {
  const names = new Set<string>()
  for (const [name, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') continue
    const type = String((value as Record<string, unknown>).type ?? '')
    if (type && isGroupProxyType(type)) names.add(name)
  }
  return names
}

export function isInfoNodeName(name: string): boolean {
  return INFO_NODE_PATTERNS.some((p) => p.test(name.trim()))
}

export function buildProxyCatalogFromYaml(yaml: string): Map<string, string> {
  const catalog = new Map<string, string>()
  const proxyBlock = extractYamlSection(yaml, 'proxies')
  for (const line of proxyBlock.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('-')) continue
    const name = parseFlowName(trimmed)
    const typeM = trimmed.match(/type:\s*(\w+)/)
    if (name && typeM) catalog.set(name, typeM[1]!)
  }
  return catalog
}

export function buildProxyCatalogFromCore(raw: Record<string, unknown>): Map<string, string> {
  const catalog = new Map<string, string>()
  for (const [name, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') continue
    const type = String((value as Record<string, unknown>).type ?? '')
    if (type && !isGroupProxyType(type)) catalog.set(name, type)
  }
  return catalog
}

export function isSelectableProxy(
  name: string,
  groupNames: Set<string>,
  catalog: Map<string, string>
): boolean {
  const n = name.trim()
  if (!n || SKIP_PROXY_NAMES.has(n.toUpperCase()) || isBuiltinTargetName(n)) return false
  if (isGroupReference(n, groupNames)) return false
  if (isInfoNodeName(n)) return false

  const type = catalog.get(n)
  if (type && isGroupProxyType(type)) return false

  if (catalog.has(n)) return true
  return isLikelyServerNodeName(n)
}

export function normalizeProxyGroups(
  groups: ProxyGroup[],
  catalog: Map<string, string>
): ProxyGroup[] {
  const groupNames = new Set(groups.map((g) => g.name))
  return groups
    .map((g) => ({
      ...g,
      nodes: g.nodes
        .filter((n) => isSelectableProxy(n.name, groupNames, catalog))
        .map((n) => ({ ...n, type: catalog.get(n.name) ?? n.type }))
    }))
    .filter((g) => g.nodes.length > 0)
}

export function pickPrimarySelectGroup(groups: ProxyGroup[]): ProxyGroup | undefined {
  const isSelect = (g: ProxyGroup) => normalizeProxyType(g.type) === 'select'
  return (
    groups.find((g) => isSelect(g) && g.name.toUpperCase() !== 'GLOBAL') ??
    groups.find((g) => isSelect(g)) ??
    groups.find((g) => g.name.toUpperCase() !== 'GLOBAL') ??
    groups[0]
  )
}

export function withMetaFlag(url: string): string {
  const u = url.trim()
  if (!u) return u
  if (u.includes('flag=meta')) return u
  return u.includes('?') ? `${u}&flag=meta` : `${u}?flag=meta`
}

export async function downloadSubscribeYaml(subscribeUrl: string): Promise<string> {
  const url = withMetaFlag(subscribeUrl)
  const opts = {
    timeout: 30_000,
    responseType: 'text' as const,
    headers: {
      'User-Agent':
        'ClashMeta/1.0 (+https://github.com/MetaCubeX/mihomo) clash.meta/1.19.27'
    }
  }

  let lastErr: unknown
  for (const extra of axiosAttemptConfigs()) {
    try {
      const res = await axios.get<string>(url, { ...opts, ...extra })
      const body = res.data?.trim()
      if (!body || !body.includes('proxies')) {
        throw new Error('订阅内容无效（无 proxies 字段）')
      }
      return body
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}

export function getSubscribeProfilePath(): string {
  return `${getProfilesDir()}/panel-subscribe.yaml`
}

export async function readSubscribeYaml(): Promise<string | null> {
  const profilePath = getSubscribeProfilePath()
  try {
    return await fs.promises.readFile(profilePath, 'utf8')
  } catch {
    try {
      return await fs.promises.readFile(getConfigFilePath(), 'utf8')
    } catch {
      return null
    }
  }
}
export async function applySubscribeConfig(yaml: string, mode?: 'rule' | 'global'): Promise<void> {
  const { configService } = await import('./config-service')
  const campusHosts = configService.appConfig?.campusHosts ?? []
  let patched = patchRuntimeConfigYaml(yaml, campusHosts)
  if (mode) {
    patched = patched.match(/^mode:\s/m)
      ? patched.replace(/^mode:\s*\S+/m, `mode: ${mode}`)
      : `mode: ${mode}\n${patched}`
  }
  const profilesDir = getProfilesDir()
  await fs.promises.mkdir(profilesDir, { recursive: true })
  const profilePath = `${profilesDir}/panel-subscribe.yaml`
  await fs.promises.writeFile(profilePath, patched, 'utf8')
  await fs.promises.writeFile(getConfigFilePath(), patched, 'utf8')
}

export function parseProxyGroups(raw: Record<string, unknown>): ProxyGroup[] {
  const groups: ProxyGroup[] = []
  for (const [name, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') continue
    const item = value as Record<string, unknown>
    const type = String(item.type ?? '')
    if (!type || !isGroupProxyType(type)) continue
    const all = Array.isArray(item.all) ? item.all.map(String) : []
    const now = item.now ? String(item.now) : undefined
    const testUrl =
      typeof item['test-url'] === 'string'
        ? item['test-url']
        : typeof item.testUrl === 'string'
          ? item.testUrl
          : undefined
    const nodes: ProxyNode[] = all.map((nodeName) => {
      const nodeRaw = raw[nodeName] as Record<string, unknown> | undefined
      return {
        name: nodeName,
        type: nodeRaw ? String(nodeRaw.type ?? 'unknown') : 'unknown',
        delay: extractDelayFromProxy(nodeRaw),
        selected: nodeName === now
      }
    })
    groups.push({ name, type, nodes, now, testUrl })
  }
  return groups
}

function extractDelayFromProxy(raw?: Record<string, unknown>): number | undefined {
  if (!raw) return undefined
  if (typeof raw.delay === 'number' && raw.delay > 0) return raw.delay
  const history = raw.history
  if (Array.isArray(history) && history.length > 0) {
    const last = history[history.length - 1] as { delay?: number }
    if (typeof last.delay === 'number' && last.delay > 0) return last.delay
  }
  return undefined
}

export function parseProxyNodes(raw: Record<string, unknown>): ProxyNode[] {
  const nodes: ProxyNode[] = []
  for (const [name, value] of Object.entries(raw)) {
    if (!value || typeof value !== 'object') continue
    const item = value as Record<string, unknown>
    const type = String(item.type ?? '')
    if (!type || isGroupProxyType(type)) continue
    const delay = extractDelayFromProxy(item)
    nodes.push({ name, type, delay })
  }
  nodes.sort((a, b) => (a.delay ?? 99999) - (b.delay ?? 99999))
  return nodes
}

/** 从订阅 YAML 离线解析节点（支持 block 与 flow `{ name: ... }` 两种格式） */
function extractYamlSection(yaml: string, key: string): string {
  const re = new RegExp(`^${key}:\\s*\\n([\\s\\S]*?)(?=^[a-zA-Z][\\w-]*:\\s*|\\Z)`, 'm')
  return yaml.match(re)?.[1] ?? ''
}

function parseFlowName(text: string): string | null {
  const quoted = text.match(/name:\s*['"]([^'"]+)['"]/)
  if (quoted) return quoted[1]!.trim()
  const plain = text.match(/name:\s*([^,}]+)/)
  return plain ? plain[1]!.trim() : null
}

function parseInlineProxyList(raw: string): string[] {
  const items: string[] = []
  let cur = ''
  let inQuote = false
  let quoteChar = ''

  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!
    if ((c === "'" || c === '"') && !inQuote) {
      inQuote = true
      quoteChar = c
      continue
    }
    if (inQuote) {
      if (c === quoteChar) {
        inQuote = false
        items.push(cur)
        cur = ''
        continue
      }
      cur += c
      continue
    }
    if (c === ',') {
      if (cur.trim()) items.push(cur.trim())
      cur = ''
      continue
    }
    if (c !== ' ') cur += c
  }
  if (cur.trim()) items.push(cur.trim())
  return items.filter(Boolean)
}

export function parseNodesFromYaml(yaml: string): { groups: ProxyGroup[]; nodes: ProxyNode[] } {
  const proxyNames: string[] = []
  const groups: ProxyGroup[] = []

  const proxyBlock = extractYamlSection(yaml, 'proxies')
  for (const line of proxyBlock.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('-')) continue
    const name = parseFlowName(trimmed)
    if (name) proxyNames.push(name)
  }
  if (proxyNames.length === 0) {
    for (const m of proxyBlock.matchAll(/^\s*-\s*name:\s*['"]?([^'"\n]+?)['"]?\s*$/gm)) {
      proxyNames.push(m[1]!.trim())
    }
  }

  const groupBlock = extractYamlSection(yaml, 'proxy-groups')
  for (const line of groupBlock.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('-')) continue

    const name = parseFlowName(trimmed)
    if (!name) continue

    const typeM = trimmed.match(/type:\s*(\w+)/)
    const type = typeM?.[1] ?? 'select'
    const proxiesM = trimmed.match(/proxies:\s*\[([\s\S]*?)\]/)
    let members: string[] = []

    if (proxiesM) {
      members = parseInlineProxyList(proxiesM[1]!)
    } else {
      const memberLines = trimmed.match(/proxies:\s*\n([\s\S]*?)(?=^\s*\w|$)/m)?.[1] ?? ''
      members = [...memberLines.matchAll(/^\s*-\s*['"]?([^'"\n]+?)['"]?\s*$/gm)].map((x) =>
        x[1]!.trim()
      )
    }

    const nodes: ProxyNode[] = members.map((n) => ({ name: n, type: 'unknown' }))
    if (nodes.length > 0) groups.push({ name, type, nodes })
  }

  if (groups.length === 0) {
    const chunks = groupBlock.split(/\n(?=\s*-\s*name:)/)
    for (const chunk of chunks) {
      const nameM = chunk.match(/^\s*-\s*name:\s*['"]?([^'"\n]+?)['"]?\s*$/m)
      if (!nameM) continue
      const typeM = chunk.match(/^\s*type:\s*(\S+)/m)
      const type = typeM?.[1] ?? 'select'
      const memberLines = chunk.match(/^\s*proxies:\s*\n([\s\S]*?)(?=^\s*\w|$)/m)?.[1] ?? ''
      const members = [...memberLines.matchAll(/^\s*-\s*['"]?([^'"\n]+?)['"]?\s*$/gm)].map((x) =>
        x[1]!.trim()
      )
      const nodes: ProxyNode[] = members.map((n) => ({ name: n, type: 'unknown' }))
      if (nodes.length > 0) groups.push({ name: nameM[1]!.trim(), type, nodes })
    }
  }

  const flatNodes: ProxyNode[] =
    groups.length > 0
      ? groups.find((g) => g.type === 'select')?.nodes ?? groups[0]?.nodes ?? []
      : proxyNames.map((name) => ({ name, type: 'unknown' }))

  const catalog = buildProxyCatalogFromYaml(yaml)
  const groupNames = new Set(groups.map((g) => g.name))
  const normalized = normalizeProxyGroups(groups, catalog)
  if (normalized.length > 0) {
    const primary = pickPrimarySelectGroup(normalized)
    return { groups: normalized, nodes: primary?.nodes ?? [] }
  }

  const fallbackNodes = flatNodes.filter((n) => isSelectableProxy(n.name, groupNames, catalog))
  return { groups: [], nodes: fallbackNodes }
}

export function formatTrafficQuota(sub?: {
  u?: number
  d?: number
  transfer_enable?: number
}): { usedLabel: string; totalLabel: string; percent: number } {
  const used = (sub?.u ?? 0) + (sub?.d ?? 0)
  const total = sub?.transfer_enable ?? 0
  const gb = (n: number) => (n / 1024 ** 3).toFixed(2)
  const percent = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
  return {
    usedLabel: gb(used),
    totalLabel: total > 0 ? gb(total) : '—',
    percent
  }
}
