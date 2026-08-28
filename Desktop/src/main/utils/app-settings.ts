import { app } from 'electron'
import { appStore } from '../services/store'

export interface AppSettings {
  autoLaunch: boolean
  keepProxy: boolean
}

export function getAppSettings(): AppSettings {
  return {
    autoLaunch: appStore.get('autoLaunch') === true,
    keepProxy: appStore.get('keepProxy') === true
  }
}

export function applyAutoLaunch(enabled: boolean): void {
  appStore.set('autoLaunch', enabled)
  if (process.platform === 'win32' || process.platform === 'darwin' || process.platform === 'linux') {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      openAsHidden: false,
      path: process.execPath,
      args: enabled ? ['--autostart'] : []
    })
  }
}

export function setKeepProxy(enabled: boolean): void {
  appStore.set('keepProxy', enabled)
}

export function syncAutoLaunchOnStartup(): void {
  applyAutoLaunch(appStore.get('autoLaunch') === true)
}
