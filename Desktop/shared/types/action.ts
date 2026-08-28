/** Core RPC methods — must match Clients/core/constant.go */
export enum ActionMethod {
  initClash = 'initClash',
  setupConfig = 'setupConfig',
  updateConfig = 'updateConfig',
  validateConfig = 'validateConfig',
  getProxies = 'getProxies',
  changeProxy = 'changeProxy',
  asyncTestDelay = 'asyncTestDelay',
  startListener = 'startListener',
  stopListener = 'stopListener',
  getTraffic = 'getTraffic',
  getIsInit = 'getIsInit',
  shutdown = 'shutdown'
}

export interface Action {
  id: string
  method: ActionMethod
  data?: unknown
}

export interface ActionResult {
  id?: string
  method: string
  data?: unknown
  code?: number
}

export type CoreEventType = 'log' | 'delay' | 'request' | 'loaded' | 'crash'

export interface CoreEvent {
  type: CoreEventType
  data: unknown
}
