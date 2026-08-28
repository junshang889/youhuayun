import type { ProxyPorts } from '@shared/types/electron-api'

export type ProxyShellType = 'powershell' | 'cmd' | 'bash' | 'zsh'

function proxyEnvEntries(ports: ProxyPorts): Array<[string, string]> {
  const httpUrl = `http://127.0.0.1:${ports.httpPort}`
  const socksUrl = `socks5://127.0.0.1:${ports.socksPort}`
  const allProxy = ports.httpPort === ports.socksPort ? httpUrl : socksUrl

  return [
    ['HTTP_PROXY', httpUrl],
    ['HTTPS_PROXY', httpUrl],
    ['ALL_PROXY', allProxy]
  ]
}

/** PowerShell 当前会话代理环境变量（逐行，可直接粘贴执行） */
export function buildPowerShellProxyCommands(ports: ProxyPorts): string {
  return proxyEnvEntries(ports)
    .map(([key, value]) => `$env:${key}="${value}"`)
    .join('\n')
}

/** CMD 当前会话代理环境变量（逐行，可直接粘贴执行） */
export function buildCmdProxyCommands(ports: ProxyPorts): string {
  return proxyEnvEntries(ports)
    .map(([key, value]) => `set "${key}=${value}"`)
    .join('\n')
}

/** bash/zsh 当前会话代理环境变量（逐行，可直接粘贴执行） */
export function buildUnixShellProxyCommands(ports: ProxyPorts): string {
  return proxyEnvEntries(ports)
    .map(([key, value]) => `export ${key}="${value}"`)
    .join('\n')
}

export function buildProxyShellCommand(type: ProxyShellType, ports: ProxyPorts): string {
  switch (type) {
    case 'powershell':
      return buildPowerShellProxyCommands(ports)
    case 'cmd':
      return buildCmdProxyCommands(ports)
    case 'bash':
    case 'zsh':
      return buildUnixShellProxyCommands(ports)
    default:
      return buildUnixShellProxyCommands(ports)
  }
}

export function proxyShellCopyLabel(type: ProxyShellType): string {
  switch (type) {
    case 'powershell':
      return 'PowerShell 已复制'
    case 'cmd':
      return 'CMD 终端已复制'
    case 'bash':
      return 'bash 终端已复制'
    case 'zsh':
      return 'zsh 终端已复制'
    default:
      return '代理命令已复制'
  }
}

export interface ProxyShellOption {
  type: ProxyShellType
  label: string
}

/** 按平台返回可用的终端代理复制选项 */
export function getProxyShellOptions(platform: string): ProxyShellOption[] {
  if (platform === 'win32') {
    return [
      { type: 'powershell', label: 'PowerShell' },
      { type: 'cmd', label: 'CMD终端' }
    ]
  }
  if (platform === 'darwin') {
    return [
      { type: 'zsh', label: 'zsh 终端' },
      { type: 'bash', label: 'bash 终端' }
    ]
  }
  return [
    { type: 'bash', label: 'bash 终端' },
    { type: 'zsh', label: 'zsh 终端' }
  ]
}
