import { app } from 'electron'
import path from 'node:path'
import fs from 'node:fs'

const CORE_NAME = process.env.CI_CLIENT_ENGLISH_NAME ?? 'porxy'

function platformDir(): string {
  switch (process.platform) {
    case 'win32':
      return 'win32'
    case 'darwin':
      return 'darwin'
    default:
      return 'linux'
  }
}

/** Go Core binary — build via Clients/setup.dart, copy to resources/core/ */
export function getCorePath(): string {
  const ext = process.platform === 'win32' ? '.exe' : ''
  const binary = `${CORE_NAME}Core${ext}`
  const devPath = path.join(app.getAppPath(), 'resources', 'core', platformDir(), binary)
  if (fs.existsSync(devPath)) return devPath
  return path.join(process.resourcesPath, 'core', platformDir(), binary)
}

/** Windows Helper 服务 — 以管理员身份启动 Core（TUN 虚拟网卡） */
export function getHelperPath(): string {
  const helperName = `${CORE_NAME}HelperService.exe`
  const devPath = path.join(app.getAppPath(), 'resources', 'core', platformDir(), helperName)
  if (fs.existsSync(devPath)) return devPath
  return path.join(process.resourcesPath, 'core', platformDir(), helperName)
}

export function getHomeDir(): string {
  const branded = process.env.CI_CLIENT_ENGLISH_NAME
  if (branded && process.platform === 'win32') {
    return path.join(app.getPath('appData'), branded)
  }
  return app.getPath('userData')
}

export function getProfilesDir(): string {
  return path.join(getHomeDir(), 'profiles')
}

export function getConfigFilePath(): string {
  return path.join(getHomeDir(), 'config.yaml')
}
