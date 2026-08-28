import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'
import { getHomeDir } from './paths'

/** mihomo 标准加载器使用的文件名（与 Clients/assets/data 一致） */
const GEO_FILES = ['GEOIP.dat', 'GEOSITE.dat'] as const

function geoSourceDirs(): string[] {
  const dirs = [
    path.join(app.getAppPath(), 'resources', 'data'),
    path.join(process.resourcesPath, 'data')
  ]
  const clientsAssets = path.resolve(app.getAppPath(), '..', '..', 'Clients', 'assets', 'data')
  if (fs.existsSync(clientsAssets)) dirs.push(clientsAssets)
  return dirs
}

function findGeoSource(name: string): string | null {
  for (const dir of geoSourceDirs()) {
    const p = path.join(dir, name)
    if (fs.existsSync(p)) return p
  }
  return null
}

export async function ensureHomeDir(): Promise<string> {
  const home = getHomeDir()
  await fs.promises.mkdir(home, { recursive: true })
  await fs.promises.mkdir(path.join(home, 'profiles'), { recursive: true })
  return home
}

export async function copyGeoAssets(homeDir: string): Promise<void> {
  for (const name of GEO_FILES) {
    const src = findGeoSource(name)
    if (!src) {
      console.warn(`[geo] missing source: ${name}`)
      continue
    }
    const dest = path.join(homeDir, name)
    const srcStat = await fs.promises.stat(src)
    let needCopy = true
    if (fs.existsSync(dest)) {
      const destStat = await fs.promises.stat(dest)
      needCopy = destStat.size < srcStat.size * 0.9
    }
    if (needCopy) {
      await fs.promises.copyFile(src, dest)
      console.log(`[geo] copied ${name} -> ${dest}`)
    }
  }
}

export async function ensureGeoAssets(homeDir: string): Promise<void> {
  await copyGeoAssets(homeDir)
  // 避免残留损坏的 metadb 触发 MMDB 下载逻辑
  for (const name of ['geoip.metadb', 'GEOIP.metadb']) {
    const p = path.join(homeDir, name)
    if (fs.existsSync(p)) {
      await fs.promises.unlink(p).catch(() => {})
    }
  }
  for (const name of GEO_FILES) {
    const dest = path.join(homeDir, name)
    if (!fs.existsSync(dest)) {
      throw new Error(`缺少 Geo 数据 ${name}，请将 GEOIP.dat / GEOSITE.dat 放入 resources/data/`)
    }
  }
}
