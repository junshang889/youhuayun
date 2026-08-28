import fs from 'node:fs'
import path from 'node:path'
import { app } from 'electron'

interface StoreSchema {
  authData: string
  token: string
  email: string
  apiBaseUrl: string
  boundSubscribeUrl: string
  selectedNode: string
  selectedGroup: string
  nodeDelays: Record<string, number>
  proxyMode: 'rule' | 'global'
  tunEnabled: boolean
  realTunEnabled: boolean
  autoLaunch: boolean
  keepProxy: boolean
  /** 下次启动是否自动恢复登录态（对应登录页「自动登录」） */
  rememberLogin: boolean
  lastPopupTimes: Record<string, number>
}

const defaults: StoreSchema = {
  authData: '',
  token: '',
  email: '',
  apiBaseUrl: '',
  boundSubscribeUrl: '',
  selectedNode: '',
  selectedGroup: '',
  nodeDelays: {},
  proxyMode: 'rule',
  tunEnabled: false,
  realTunEnabled: false,
  autoLaunch: false,
  keepProxy: false,
  rememberLogin: true,
  lastPopupTimes: {}
}

function storePath(): string {
  return path.join(app.getPath('userData'), 'app-store.json')
}

function readAll(): StoreSchema {
  try {
    const raw = fs.readFileSync(storePath(), 'utf8')
    return { ...defaults, ...JSON.parse(raw) }
  } catch {
    return { ...defaults }
  }
}

function writeAll(data: StoreSchema): void {
  fs.mkdirSync(path.dirname(storePath()), { recursive: true })
  fs.writeFileSync(storePath(), JSON.stringify(data, null, 2), 'utf8')
}

export const appStore = {
  get<K extends keyof StoreSchema>(key: K): StoreSchema[K] {
    return readAll()[key]
  },
  set<K extends keyof StoreSchema>(key: K, value: StoreSchema[K]): void {
    const data = readAll()
    data[key] = value
    writeAll(data)
  }
}
