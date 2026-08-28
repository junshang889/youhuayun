import fs from 'node:fs'
import { ActionMethod } from '@shared/types/action'
import { coreService } from './core-service'
import { vpnController } from '../controllers/vpn-controller'
import { getConfigFilePath } from '../utils/paths'
import { buildFallbackConfigYaml, parseProxyLinks } from './proxy-link-parser'

const FALLBACK_PORT = 17890
const PROBE_URL = 'https://www.gstatic.com/generate_204'

interface ConfigSnapshot {
  path: string
  existed: boolean
  content: string | null
}

class FallbackProxyService {
  private cachedLinks: string[] = []
  private running = false
  private listenerStarted = false
  private snapshot: ConfigSnapshot | null = null

  get isRunning(): boolean {
    return this.running
  }

  get hasLinks(): boolean {
    return this.cachedLinks.length > 0
  }

  get proxyUrl(): string {
    return `socks5://127.0.0.1:${FALLBACK_PORT}`
  }

  async start(links: string[]): Promise<boolean> {
    const normalized = links.map((l) => l.trim()).filter(Boolean)
    if (normalized.length === 0) return false

    if (this.running && sameLinks(this.cachedLinks, normalized)) {
      return true
    }

    if (this.running) {
      await this.stop()
    }

    const proxies = parseProxyLinks(normalized)
    if (proxies.length === 0) {
      console.warn('[fallback-proxy] no valid proxy links')
      return false
    }

    if (vpnController.getStatus().running) {
      throw new Error('请先断开加速连接，再启动 API 连接代理')
    }

    await vpnController.initCore()

    const snapshot = await this.snapshotConfig()
    if (!snapshot) {
      console.warn('[fallback-proxy] config snapshot unavailable')
      return false
    }

    try {
      const yaml = buildFallbackConfigYaml(proxies, FALLBACK_PORT)
      await fs.promises.writeFile(getConfigFilePath(), yaml, 'utf8')

      const setupErr = await coreService.invoke<string>(
        ActionMethod.setupConfig,
        JSON.stringify({ 'selected-map': {}, 'test-url': PROBE_URL }),
        120_000
      )
      if (setupErr?.trim()) {
        throw new Error(setupErr)
      }

      const ok = await coreService.invoke<boolean>(ActionMethod.startListener)
      if (!ok) {
        throw new Error('启动连接代理失败')
      }

      this.cachedLinks = normalized
      this.snapshot = snapshot
      this.listenerStarted = true
      this.running = true
      return true
    } catch (e) {
      console.warn('[fallback-proxy] start failed:', e)
      await this.restoreSnapshot(snapshot)
      this.running = false
      this.listenerStarted = false
      this.snapshot = null
      return false
    }
  }

  async stop(): Promise<void> {
    const snapshot = this.snapshot
    const shouldStopListener = this.listenerStarted

    this.running = false
    this.listenerStarted = false
    this.cachedLinks = []
    this.snapshot = null

    if (shouldStopListener) {
      try {
        await coreService.invoke<boolean>(ActionMethod.stopListener)
      } catch (e) {
        console.warn('[fallback-proxy] stopListener:', e)
      }
    }

    await this.restoreSnapshot(snapshot)
  }

  private async snapshotConfig(): Promise<ConfigSnapshot | null> {
    try {
      const path = getConfigFilePath()
      if (!fs.existsSync(path)) {
        return { path, existed: false, content: null }
      }
      const content = await fs.promises.readFile(path, 'utf8')
      return { path, existed: true, content }
    } catch (e) {
      console.warn('[fallback-proxy] snapshot failed:', e)
      return null
    }
  }

  private async restoreSnapshot(snapshot: ConfigSnapshot | null): Promise<void> {
    if (!snapshot) return
    try {
      if (!snapshot.existed) {
        if (fs.existsSync(snapshot.path)) {
          await fs.promises.unlink(snapshot.path)
        }
        return
      }
      await fs.promises.writeFile(snapshot.path, snapshot.content ?? '', 'utf8')
    } catch (e) {
      console.warn('[fallback-proxy] restore config failed:', e)
    }
  }
}

function sameLinks(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  return a.every((v, i) => v === b[i])
}

export const fallbackProxyService = new FallbackProxyService()
