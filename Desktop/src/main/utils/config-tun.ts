import fs from 'node:fs'
import { getConfigFilePath } from './paths'

const TUN_DEVICE = 'ProxyDesktop'

export function buildTunYamlBlock(enabled: boolean): string {
  if (enabled) {
    return `tun:
  enable: true
  device: ${TUN_DEVICE}
  stack: mixed
  auto-route: true
  dns-hijack:
    - any:53
`
  }
  return `tun:
  enable: false
  stack: mixed
  auto-route: false
`
}

export function patchConfigTunContent(raw: string, enabled: boolean): string {
  const withoutTun = raw.replace(
    /^tun:\r?\n(?:  [^\n]+\r?\n(?:    - [^\n]+\r?\n|  [^\n]+\r?\n)*)*/m,
    ''
  )
  const block = buildTunYamlBlock(enabled)
  if (/^mode:/m.test(withoutTun)) {
    return withoutTun.replace(/^mode:[^\n]*\n/m, (line) => line + block)
  }
  if (/^mixed-port:/m.test(withoutTun)) {
    return withoutTun.replace(/^mixed-port:[^\n]*\n/m, (line) => line + block)
  }
  return block + withoutTun.replace(/^\n+/, '')
}

export async function patchConfigTun(enabled: boolean): Promise<void> {
  const configPath = getConfigFilePath()
  if (!fs.existsSync(configPath)) return
  const raw = await fs.promises.readFile(configPath, 'utf8')
  const patched = patchConfigTunContent(raw, enabled)
  if (patched !== raw) {
    await fs.promises.writeFile(configPath, patched, 'utf8')
  }
}

/** Core updateConfig 所需的 TUN 参数（字段需完整，避免 Core 空指针） */
export function buildTunUpdatePayload(enabled: boolean): Record<string, unknown> {
  return {
    tun: {
      enable: enabled,
      device: TUN_DEVICE,
      stack: 'mixed',
      'dns-hijack': ['any:53'],
      'auto-route': enabled,
      'route-address': []
    }
  }
}
