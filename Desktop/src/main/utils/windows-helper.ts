import { execFile } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { getCorePath, getHelperPath } from './paths'

const execFileAsync = promisify(execFile)

export const HELPER_SERVICE_NAME = 'porxyHelperService'
export const HELPER_PORT = 47890

export class TunAdminError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TunAdminError'
  }
}

function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256')
  hash.update(fs.readFileSync(filePath))
  return hash.digest('hex')
}

function expectedCoreSha256(): string {
  return sha256File(getCorePath())
}

async function helperRequest(
  method: 'GET' | 'POST',
  pathName: string,
  body?: string
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: HELPER_PORT,
        path: pathName,
        method,
        headers: body
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
          : undefined,
        timeout: 3000
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (c) => chunks.push(c))
        res.on('error', reject)
        res.on('end', () => {
          resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') })
        })
      }
    )
    req.on('error', reject)
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('helper timeout'))
    })
    if (body) req.write(body)
    req.end()
  })
}

/** 读取 47890 端口上已运行的 Helper 返回的 Core 指纹（无则 null） */
async function readPortHelperToken(): Promise<string | null> {
  try {
    const res = await helperRequest('GET', '/ping')
    if (res.status === 200 && /^[a-f0-9]{64}$/i.test(res.body.trim())) {
      return res.body.trim().toLowerCase()
    }
  } catch {
    /* 端口无监听 */
  }
  return null
}

async function findListeningHelperServiceName(): Promise<string | null> {
  if (process.platform !== 'win32') return null
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `(Get-NetTCPConnection -LocalPort ${HELPER_PORT} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1).OwningProcess`
      ],
      { windowsHide: true }
    )
    const pid = Number.parseInt(stdout.toString().trim(), 10)
    if (!Number.isFinite(pid) || pid <= 0) return null
    const { stdout: procOut } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").Name`
      ],
      { windowsHide: true }
    )
    return procOut.toString().trim() || null
  } catch {
    return null
  }
}

export async function pingHelper(): Promise<boolean> {
  try {
    const token = await readPortHelperToken()
    return token === expectedCoreSha256()
  } catch {
    return false
  }
}

export async function checkHelperRunning(): Promise<boolean> {
  return pingHelper()
}

async function queryHelperService(): Promise<'none' | 'presence' | 'running'> {
  if (process.platform !== 'win32') return 'none'
  try {
    const { stdout } = await execFileAsync('sc', ['query', HELPER_SERVICE_NAME], {
      windowsHide: true
    })
    const output = stdout.toString()
    if (!output.includes('RUNNING')) return 'presence'
    return (await pingHelper()) ? 'running' : 'presence'
  } catch {
    return 'none'
  }
}

async function runAsAdminBatch(lines: string[]): Promise<boolean> {
  const batPath = path.join(os.tmpdir(), `proxy-desktop-helper-${Date.now()}.bat`)
  await fs.promises.writeFile(batPath, `${lines.join('\r\n')}\r\n`, 'utf8')
  const escaped = batPath.replace(/'/g, "''")
  const ps = `Start-Process -FilePath '${escaped}' -Verb RunAs -Wait -WindowStyle Hidden`
  try {
    await execFileAsync('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true })
    return true
  } catch {
    return false
  }
}

async function assertPortAvailableForInstall(): Promise<void> {
  const token = await readPortHelperToken()
  if (!token) return

  const expected = expectedCoreSha256()
  if (token === expected) return

  const procName = (await findListeningHelperServiceName()) ?? '其他客户端'
  throw new TunAdminError(
    `端口 ${HELPER_PORT} 已被「${procName}」占用，且与当前 Core 不匹配。` +
      `请先在「服务」中停止旧版 Helper 服务（如 kk-proxyHelperService），或关闭旧客户端后重试。`
  )
}

/** 注册并启动 Helper 服务（触发 UAC，与 Flutter registerService 对齐） */
export async function registerHelperService(): Promise<void> {
  if (process.platform !== 'win32') return

  const helperPath = getHelperPath()
  if (!fs.existsSync(helperPath)) {
    throw new TunAdminError(
      `虚拟网卡组件未找到: ${helperPath}\n请先运行 Desktop\\scripts\\copy-core.ps1`
    )
  }

  if (await pingHelper()) return

  await assertPortAvailableForInstall()

  const status = await queryHelperService()
  const batLines: string[] = ['@echo off']
  if (status === 'presence') {
    batLines.push(`taskkill /F /IM ${HELPER_SERVICE_NAME}.exe >nul 2>&1`)
    batLines.push(`sc delete ${HELPER_SERVICE_NAME}`)
  }
  batLines.push(`sc create ${HELPER_SERVICE_NAME} binPath= "${helperPath}" start= auto`)
  batLines.push(`sc start ${HELPER_SERVICE_NAME}`)

  const elevated = await runAsAdminBatch(batLines)
  if (!elevated) {
    throw new TunAdminError('已取消管理员授权，无法安装虚拟网卡组件')
  }

  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 600))
    if (await pingHelper()) return
  }

  const portToken = await readPortHelperToken()
  if (portToken && portToken !== expectedCoreSha256()) {
    throw new TunAdminError(
      '虚拟网卡服务启动失败：端口被其他客户端占用。请停止 kk-proxyHelperService 等服务后重试。'
    )
  }

  throw new TunAdminError(
    '虚拟网卡服务安装失败。请运行 Desktop\\scripts\\copy-core.ps1 重新编译 Helper，并以管理员身份重试。'
  )
}

export async function startCoreByHelper(arg: string | number): Promise<boolean> {
  try {
    const body = JSON.stringify({ path: getCorePath(), arg: String(arg) })
    const res = await helperRequest('POST', '/start', body)
    return res.status === 200 && res.body.trim() === ''
  } catch {
    return false
  }
}

export async function stopCoreByHelper(): Promise<void> {
  try {
    await helperRequest('POST', '/stop')
  } catch {
    /* ignore */
  }
}

/** 开启 TUN 前请求管理员授权（安装 Helper / 虚拟网卡组件） */
export async function authorizeTunAdmin(): Promise<void> {
  if (process.platform !== 'win32') return
  if (await pingHelper()) return
  await registerHelperService()
}
