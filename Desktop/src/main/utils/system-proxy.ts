import { execFileSync } from 'node:child_process'

/** 与 Clients/lib/models/config.dart defaultBypassDomain 对齐 */
const DEFAULT_BYPASS = [
  '*zhihu.com',
  '*zhimg.com',
  '*jd.com',
  '100ime-iat-api.xfyun.cn',
  '*360buyimg.com',
  'localhost',
  '*.local',
  '127.*',
  '10.*',
  '172.16.*',
  '172.17.*',
  '172.18.*',
  '172.19.*',
  '172.2*',
  '172.30.*',
  '172.31.*',
  '192.168.*'
].join(';')

const REFRESH_SCRIPT = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class WinInetRefresh {
  [DllImport("wininet.dll", SetLastError=true)]
  public static extern bool InternetSetOption(IntPtr hInternet, int dwOption, IntPtr lpBuffer, int dwBufferLength);
}
"@
[WinInetRefresh]::InternetSetOption([IntPtr]::Zero, 39, [IntPtr]::Zero, 0) | Out-Null
[WinInetRefresh]::InternetSetOption([IntPtr]::Zero, 37, [IntPtr]::Zero, 0) | Out-Null
`.trim()

function runPowerShell(script: string): void {
  execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { windowsHide: true, stdio: 'ignore' }
  )
}

function refreshWinInet(): void {
  runPowerShell(REFRESH_SCRIPT)
}

function listMacNetworkServices(): string[] {
  const out = execFileSync('networksetup', ['-listallnetworkservices'], {
    encoding: 'utf8'
  })
  return out
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('*') && !line.startsWith('('))
}

function macBypassDomains(bypass: string): string[] {
  return bypass
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => item.replace(/^\*\.?/, '').replace(/^\*/, ''))
    .filter((item) => item.includes('.') || item === 'localhost')
}

function setMacProxyForService(service: string, port: number, bypassDomains: string[]): void {
  const host = '127.0.0.1'
  const portStr = String(port)
  execFileSync('networksetup', ['-setwebproxy', service, host, portStr, 'off'], { stdio: 'ignore' })
  execFileSync('networksetup', ['-setsecurewebproxy', service, host, portStr, 'off'], {
    stdio: 'ignore'
  })
  execFileSync('networksetup', ['-setsocksfirewallproxy', service, host, portStr, 'off'], {
    stdio: 'ignore'
  })
  if (bypassDomains.length > 0) {
    execFileSync('networksetup', ['-setproxybypassdomains', service, ...bypassDomains], {
      stdio: 'ignore'
    })
  }
}

function disableMacProxyForService(service: string): void {
  execFileSync('networksetup', ['-setwebproxystate', service, 'off'], { stdio: 'ignore' })
  execFileSync('networksetup', ['-setsecurewebproxystate', service, 'off'], { stdio: 'ignore' })
  execFileSync('networksetup', ['-setsocksfirewallproxystate', service, 'off'], { stdio: 'ignore' })
}

/** 开启 Windows 系统代理，指向 Core mixed-port */
export function enableSystemProxy(port: number, bypass = DEFAULT_BYPASS): void {
  if (process.platform === 'darwin') {
    const services = listMacNetworkServices()
    if (services.length === 0) {
      throw new Error('未找到可用的网络服务，无法设置系统代理')
    }
    const bypassDomains = macBypassDomains(bypass)
    const errors: string[] = []
    for (const service of services) {
      try {
        setMacProxyForService(service, port, bypassDomains)
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err)
        errors.push(`${service}: ${detail}`)
        console.warn('[system-proxy] macOS', service, detail)
      }
    }
    if (errors.length === services.length) {
      throw new Error(`系统代理设置失败: ${errors[0]}`)
    }
    return
  }

  if (process.platform !== 'win32') return

  const server = `127.0.0.1:${port}`
  const script = `
Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name ProxyEnable -Value 1
Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name ProxyServer -Value '${server}'
Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name ProxyOverride -Value '${bypass}'
`.trim()

  runPowerShell(script)
  refreshWinInet()
}

/** 关闭系统代理 */
export function disableSystemProxy(): void {
  if (process.platform === 'darwin') {
    for (const service of listMacNetworkServices()) {
      try {
        disableMacProxyForService(service)
      } catch (err) {
        console.warn('[system-proxy] macOS disable', service, err)
      }
    }
    return
  }

  if (process.platform !== 'win32') return

  runPowerShell(
    "Set-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings' -Name ProxyEnable -Value 0"
  )
  refreshWinInet()
}
