import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { getCorePath } from './paths'

const execFileAsync = promisify(execFile)

function parseOsascriptError(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err)
  if (msg.includes('User canceled') || msg.includes('-128')) {
    return new Error('已取消管理员授权')
  }
  return new Error(`管理员授权失败: ${msg}`)
}

/** 弹出 macOS 管理员密码框（对齐 Windows UAC） */
export async function authorizeTunAdmin(): Promise<void> {
  try {
    await execFileAsync('osascript', [
      '-e',
      'do shell script "echo authorized" with administrator privileges'
    ])
  } catch (err) {
    throw parseOsascriptError(err)
  }
}

/** 以管理员身份启动 Core（TUN 创建设备需要 root） */
export async function spawnCoreElevated(socketArg: string | number): Promise<void> {
  const corePath = getCorePath()
  const shellCmd = `"${corePath.replace(/"/g, '\\"')}" "${String(socketArg).replace(/"/g, '\\"')}"`
  try {
    await execFileAsync('osascript', [
      '-e',
      `do shell script ${JSON.stringify(shellCmd)} with administrator privileges`
    ])
  } catch (err) {
    throw parseOsascriptError(err)
  }
}

/** 停止提权启动的 Core 进程 */
export async function stopElevatedCore(): Promise<void> {
  const binName = path.basename(getCorePath())
  const killCmd = `killall ${binName} 2>/dev/null || true`
  try {
    await execFileAsync('osascript', [
      '-e',
      `do shell script ${JSON.stringify(killCmd)} with administrator privileges`
    ])
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    if (msg.includes('User canceled') || msg.includes('-128')) return
    console.warn('[mac-helper] stopElevatedCore:', msg)
  }
}
