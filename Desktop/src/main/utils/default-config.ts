import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { getConfigFilePath, getHomeDir } from './paths'
import { patchRuntimeConfigYaml } from './config-patch'

/** 与 Clients/lib/models/clash_config.dart defaultMixedPort 对齐 */
const DEFAULT_MIXED_PORT = 7990

const DEFAULT_CONFIG_YAML = `# Proxy Desktop — 默认配置（导入订阅后会被覆盖）
geodata-mode: true
geodata-loader: standard
mixed-port: ${DEFAULT_MIXED_PORT}
allow-lan: false
mode: rule
log-level: info
ipv6: true
unified-delay: true
tcp-concurrent: true
find-process-mode: always

tun:
  enable: false
  stack: mixed
  auto-route: false

proxies: []

proxy-groups:
  - name: GLOBAL
    type: select
    proxies:
      - DIRECT

rules:
  - MATCH,GLOBAL
`

/** 首次连接前写入 config.yaml，避免 Core setupConfig 因文件缺失报错 */
export async function ensureDefaultConfig(): Promise<string> {
  const configPath = getConfigFilePath()
  if (fs.existsSync(configPath)) return configPath

  await fs.promises.mkdir(getHomeDir(), { recursive: true })
  await fs.promises.writeFile(configPath, DEFAULT_CONFIG_YAML, 'utf8')
  return configPath
}

/** 连接前确保 config.yaml 已注入 geodata-loader 等运行时补丁 */
export async function ensureRuntimeConfig(): Promise<void> {
  const configPath = getConfigFilePath()
  if (!fs.existsSync(configPath)) {
    await ensureDefaultConfig()
    return
  }

  const raw = await fs.promises.readFile(configPath, 'utf8')
  const patched = patchRuntimeConfigYaml(raw)
  if (patched !== raw) {
    await fs.promises.writeFile(configPath, patched, 'utf8')
  }
}

export function getDefaultMixedPort(): number {
  return DEFAULT_MIXED_PORT
}

/** 从 config.yaml 读取 mixed-port（订阅导入后会覆盖默认值） */
function readYamlPort(raw: string, key: string): number {
  const match = raw.match(new RegExp(`^${key}:\\s*(\\d+)\\s*$`, 'm'))
  if (!match) return 0
  const port = Number.parseInt(match[1], 10)
  return Number.isFinite(port) && port > 0 ? port : 0
}

export function readMixedPortFromConfig(): number {
  const configPath = getConfigFilePath()
  if (!fs.existsSync(configPath)) return DEFAULT_MIXED_PORT

  const raw = fs.readFileSync(configPath, 'utf8')
  return readYamlPort(raw, 'mixed-port') || DEFAULT_MIXED_PORT
}

/** http(s) 与 socks 端口 — 与订阅 config.yaml 对齐 */
export function readProxyPortsFromConfig(): { httpPort: number; socksPort: number } {
  const configPath = getConfigFilePath()
  if (!fs.existsSync(configPath)) {
    return { httpPort: DEFAULT_MIXED_PORT, socksPort: DEFAULT_MIXED_PORT }
  }

  const raw = fs.readFileSync(configPath, 'utf8')
  const mixedPort = readYamlPort(raw, 'mixed-port') || DEFAULT_MIXED_PORT
  const port = readYamlPort(raw, 'port')
  const socksPort = readYamlPort(raw, 'socks-port')

  const httpPort = port > 0 ? port : mixedPort
  const socks = socksPort > 0 ? socksPort : port > 0 ? port + 1 : mixedPort
  return { httpPort, socksPort: socks }
}
