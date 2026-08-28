import { EventEmitter } from 'node:events'
import net from 'node:net'
import { spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { ActionMethod, type ActionResult, type CoreEvent } from '@shared/types/action'
import { getCorePath } from '../utils/paths'
import { spawnCoreElevated, stopElevatedCore } from '../utils/mac-helper'
import { checkHelperRunning, startCoreByHelper, stopCoreByHelper } from '../utils/windows-helper'
import { appStore } from './store'

/**
 * Socket RPC bridge to Go Core — port of Clients/lib/core/service.dart
 */
export class CoreService extends EventEmitter {
  private server: net.Server | null = null
  private socket: net.Socket | null = null
  private process: ChildProcess | null = null
  private buffer = ''
  private pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()
  private started = false
  private startedViaHelper = false
  private lastBindArg: string | number | null = null
  private socketGeneration = 0

  isReady(): boolean {
    return this.started && this.socket !== null && !this.socket.destroyed
  }

  async start(): Promise<void> {
    if (this.started) return
    const arg = await this.bindServer()
    this.lastBindArg = arg
    await this.spawnCore(arg)
    await this.waitForSocket()
    this.started = true
  }

  async restart(): Promise<void> {
    await this.teardownCore()
    if (this.lastBindArg == null) {
      this.lastBindArg = await this.bindServer()
    }
    await this.spawnCore(this.lastBindArg)
    await this.waitForSocket()
    this.started = true
  }

  private bindServer(): Promise<string | number> {
    return new Promise((resolve, reject) => {
      if (process.platform === 'win32') {
        this.server = net.createServer((socket) => this.attachSocket(socket))
        this.server.on('error', (err) => {
          console.error('[core-server]', err)
          reject(err)
        })
        this.server.listen(0, '127.0.0.1', () => {
          const addr = this.server!.address()
          if (addr && typeof addr === 'object') resolve(addr.port)
          else reject(new Error('failed to bind tcp'))
        })
      } else {
        const sockPath = `/tmp/proxyDesktop_${Math.floor(Math.random() * 10000)}.sock`
        this.server = net.createServer((socket) => this.attachSocket(socket))
        this.server.on('error', (err) => {
          console.error('[core-server]', err)
          reject(err)
        })
        this.server.listen(sockPath, () => resolve(sockPath))
      }
    })
  }

  private handleSocketLost(reason: string): void {
    this.socket = null
    this.started = false
    this.pending.forEach((p) => p.reject(new Error(`Core 连接断开: ${reason}`)))
    this.pending.clear()
    this.emit('event', { type: 'crash', data: reason } satisfies CoreEvent)
  }

  private attachSocket(socket: net.Socket): void {
    const gen = ++this.socketGeneration
    this.socket?.destroy()
    this.socket = socket
    this.buffer = ''

    const onLost = (reason: string): void => {
      if (gen !== this.socketGeneration || this.socket !== socket) return
      this.handleSocketLost(reason)
    }

    socket.setNoDelay(true)
    socket.on('data', (chunk) => {
      this.buffer += chunk.toString()
      const lines = this.buffer.split('\n')
      this.buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (line.trim()) this.onLine(line.trim())
      }
    })
    socket.on('close', () => onLost('socket closed'))
    socket.on('error', (err) => {
      console.warn('[core-socket]', err.message)
      onLost(err.message)
    })
  }

  private waitForSocket(): Promise<void> {
    if (this.socket) return Promise.resolve()
    return new Promise((resolve) => {
      const check = (): void => {
        if (this.socket) resolve()
        else setTimeout(check, 50)
      }
      check()
    })
  }

  private coreMissingHint(): string {
    if (process.platform === 'darwin') {
      return '请将 porxyCore 放到 resources/core/darwin/，或运行 scripts/copy-core-mac.sh'
    }
    return '请先运行 scripts/copy-core.ps1'
  }

  private async spawnCore(arg: string | number): Promise<void> {
    const corePath = getCorePath()
    if (!fs.existsSync(corePath)) {
      throw new Error(`Core 未找到: ${corePath}，${this.coreMissingHint()}`)
    }

    if (process.platform === 'darwin' && appStore.get('realTunEnabled') === true) {
      await spawnCoreElevated(arg)
      this.startedViaHelper = true
      return
    }

    if (process.platform === 'win32' && (await checkHelperRunning())) {
      const ok = await startCoreByHelper(arg)
      if (ok) {
        this.startedViaHelper = true
        return
      }
    }

    this.startedViaHelper = false
    this.process = spawn(corePath, [String(arg)], { stdio: ['ignore', 'pipe', 'pipe'] })
    this.process.stderr?.on('data', (buf) => console.warn('[core]', buf.toString()))
    this.process.on('exit', (code) => {
      this.started = false
      this.emit('event', { type: 'crash', data: `exit ${code}` } satisfies CoreEvent)
    })
  }

  private async teardownCore(): Promise<void> {
    try {
      if (this.started) {
        await this.invoke(ActionMethod.shutdown)
      }
    } catch {
      /* core may already be gone */
    }
    this.socket?.destroy()
    this.socket = null
    if (process.platform === 'win32') {
      await stopCoreByHelper()
    } else if (process.platform === 'darwin' && this.startedViaHelper) {
      await stopElevatedCore()
    }
    this.process?.kill()
    this.process = null
    this.started = false
    this.startedViaHelper = false
    this.pending.forEach((p) => p.reject(new Error('Core 已重启')))
    this.pending.clear()
  }

  invoke<T = unknown>(method: ActionMethod, data?: unknown, timeoutMs = 30_000): Promise<T> {
    if (!this.socket || this.socket.destroyed) {
      return Promise.reject(new Error('Core 未连接'))
    }
    const id = `${method}#${randomUUID()}`
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`Core timeout: ${id}`))
      }, timeoutMs)
      this.pending.set(id, {
        resolve: (v) => {
          clearTimeout(timer)
          resolve(v as T)
        },
        reject: (e) => {
          clearTimeout(timer)
          reject(e)
        }
      })
      try {
        this.socket.write(JSON.stringify({ id, method, data }) + '\n')
      } catch (err) {
        clearTimeout(timer)
        this.pending.delete(id)
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    })
  }

  private onLine(line: string): void {
    let result: ActionResult
    try {
      result = JSON.parse(line) as ActionResult
    } catch (err) {
      console.warn('[core-parse]', err)
      return
    }
    if (!result.id) {
      this.emit('event', result.data)
      return
    }
    const p = this.pending.get(result.id)
    if (p) {
      if (result.code === -1) p.reject(new Error(String(result.data)))
      else p.resolve(result.data)
      this.pending.delete(result.id)
    }
  }

  async shutdown(): Promise<void> {
    await this.teardownCore()
    this.server?.close()
    this.server = null
    this.lastBindArg = null
  }
}

export const coreService = new CoreService()
