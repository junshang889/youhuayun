import axios from 'axios'
import { app } from 'electron'
import type { UpdateInfo } from '@shared/types/panel'

function compareVersions(remote: string, current: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((part) => parseInt(part, 10) || 0)
  const a = parse(remote)
  const b = parse(current)
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

function platformKey(): string {
  switch (process.platform) {
    case 'win32':
      return 'windows'
    case 'darwin':
      return 'macos'
    case 'linux':
      return 'linux'
    default:
      return process.platform
  }
}

export async function checkForUpdate(updateUrl: string): Promise<UpdateInfo | null> {
  const url = updateUrl.trim()
  if (!url) return null

  try {
    const res = await axios.get<Record<string, unknown>>(url, {
      timeout: 15_000,
      validateStatus: (s) => s >= 200 && s < 300
    })
    const data = res.data
    if (!data || typeof data !== 'object') return null

    const platform = platformKey()
    let remoteVersion: string | undefined
    let body = ''
    let downloadUrl = ''
    let forceUpdate = false

    const platforms = data.platforms
    if (platforms && typeof platforms === 'object' && platform in platforms) {
      const platformData = (platforms as Record<string, unknown>)[platform]
      if (platformData && typeof platformData === 'object') {
        const pd = platformData as Record<string, unknown>
        remoteVersion = typeof pd.version === 'string' ? pd.version : undefined
        body = typeof pd.body === 'string' ? pd.body : ''
        downloadUrl =
          (typeof pd.download_url === 'string' ? pd.download_url : '') ||
          (typeof data.download_url === 'string' ? data.download_url : '')
      }
    } else {
      remoteVersion = typeof data.version === 'string' ? data.version : undefined
      body = typeof data.body === 'string' ? data.body : ''
      downloadUrl = typeof data.download_url === 'string' ? data.download_url : ''
    }

    if (data.force_update != null) {
      forceUpdate = Number(data.force_update) === 1
    }

    if (!remoteVersion) return null

    const currentVersion = app.getVersion()
    if (compareVersions(remoteVersion.replace(/^v/i, ''), currentVersion) <= 0) {
      return null
    }

    return {
      version: remoteVersion,
      body,
      downloadUrl,
      forceUpdate
    }
  } catch {
    return null
  }
}
