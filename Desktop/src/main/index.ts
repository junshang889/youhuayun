import { app, BrowserWindow, ipcMain, session, shell } from 'electron'
import { join } from 'node:path'
import { panelController } from './controllers/panel-controller'
import { vpnController } from './controllers/vpn-controller'
import { checkHelperRunning } from './utils/windows-helper'
import { appStore } from './services/store'
import { coreService } from './services/core-service'
import { ensureRuntimeConfig } from './utils/default-config'
import { copyGeoAssets, ensureHomeDir } from './utils/init-geo'
import { openSupportModalWindow, openSupportWindow } from './utils/support-window'
import { appendCoreEvent, clearLogs, getLogs } from './services/log-buffer'
import {
  applyAutoLaunch,
  getAppSettings,
  setKeepProxy,
  syncAutoLaunchOnStartup
} from './utils/app-settings'
import { readProxyPortsFromConfig } from './utils/default-config'
import type { CoreEvent } from '@shared/types/action'
import { safeBroadcast, safeSendToWindow } from './utils/window-broadcast'
import { configService } from './services/config-service'
import { checkForUpdate } from './services/update-service'
import { isAllowedExternalUrl, normalizeExternalUrl } from '@shared/utils/external-url'

const isDev = !app.isPackaged
let mainWindow: BrowserWindow | null = null
let backendStarted = false

if (!app.requestSingleInstanceLock()) {
  app.quit()
}

function broadcastCoreEvent(data: unknown): void {
  safeBroadcast('core:event', data)
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 960,
    height: 640,
    minWidth: 860,
    minHeight: 580,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webviewTag: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.on('did-finish-load', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return
    if (isDev) {
      mainWindow.webContents.openDevTools({ mode: 'detach' })
    }
    void startBackend(mainWindow)
  })

  mainWindow.webContents.on('did-fail-load', (_event, code, desc, url) => {
    console.error('[did-fail-load]', code, desc, url)
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-attach-webview', (_event, webPreferences, params) => {
    if (params.partition !== 'persist:support') return
    delete (webPreferences as Record<string, unknown>).preload
    webPreferences.nodeIntegration = false
    webPreferences.contextIsolation = false
    webPreferences.sandbox = false
    webPreferences.webSecurity = true
  })

  mainWindow.webContents.on('did-attach-webview', (_event, webContents) => {
    webContents.setWindowOpenHandler(({ url }) => {
      void shell.openExternal(url)
      return { action: 'deny' }
    })
  })

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

async function startBackend(win: BrowserWindow): Promise<void> {
  if (backendStarted) return
  backendStarted = true

  try {
    if (process.platform === 'win32' && (await checkHelperRunning())) {
      appStore.set('realTunEnabled', true)
    }
    await vpnController.initCore()
    const home = await ensureHomeDir()
    await copyGeoAssets(home)
    await ensureRuntimeConfig()
    await panelController.init()
    const payload = {
      session: panelController.getSession(),
      proxyState: panelController.getProxyState(),
      vpnStatus: vpnController.getStatus()
    }
    safeSendToWindow(win, 'vpn:status', payload.vpnStatus)
    safeBroadcast('app:backendReady', payload)
  } catch (err) {
    console.error('[init]', err)
    safeSendToWindow(win, 'vpn:status', {
      coreReady: false,
      running: false,
      message: err instanceof Error ? err.message : '初始化失败'
    })
  }
}

function registerIpc(): void {
  ipcMain.handle('app:getVersion', () => app.getVersion())
  ipcMain.handle('app:checkUpdate', async () => {
    const updateUrl = configService.appConfig?.updateUrl ?? ''
    return checkForUpdate(updateUrl)
  })
  ipcMain.handle('app:minimizeWindow', () => {
    mainWindow?.minimize()
  })
  ipcMain.handle('app:closeWindow', () => {
    mainWindow?.close()
  })
  ipcMain.handle('app:toggleMaximizeWindow', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
      return false
    }
    mainWindow.maximize()
    return true
  })
  ipcMain.handle('app:openExternal', async (_, url: string) => {
    if (typeof url !== 'string') {
      throw new Error('无效的链接')
    }
    const normalized = normalizeExternalUrl(url)
    if (!normalized || !isAllowedExternalUrl(normalized)) {
      throw new Error('不支持的链接格式')
    }
    await shell.openExternal(normalized)
  })

  ipcMain.handle('app:openSupport', async () => {
    const url = panelController.getSupportUrl()
    if (!url) throw new Error('未配置在线客服')
    openSupportWindow(url)
  })

  ipcMain.handle('app:openSupportModal', async (_, url: string) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      throw new Error('主窗口未就绪')
    }
    if (typeof url !== 'string' || !url.startsWith('http')) {
      throw new Error('无效的客服链接')
    }
    openSupportModalWindow(url, mainWindow)
  })

  ipcMain.handle('app:getSettings', () => getAppSettings())
  ipcMain.handle('app:setAutoLaunch', (_, enabled: boolean) => {
    applyAutoLaunch(enabled === true)
    return getAppSettings()
  })
  ipcMain.handle('app:setKeepProxy', (_, enabled: boolean) => {
    setKeepProxy(enabled === true)
    return getAppSettings()
  })
  ipcMain.handle('app:getProxyPorts', () => readProxyPortsFromConfig())
  ipcMain.handle('app:getLogs', () => getLogs())
  ipcMain.handle('app:clearLogs', () => {
    clearLogs()
    return getLogs()
  })

  ipcMain.handle('vpn:getStatus', () => vpnController.getStatus())
  ipcMain.handle('vpn:connect', async () => {
    const selectedMap = panelController.getSelectedMap()
    await vpnController.connect(selectedMap)
    await panelController.applySelectionToCore()
    await panelController.loadNodes()
    return { status: vpnController.getStatus(), proxyState: panelController.getProxyState() }
  })
  ipcMain.handle('vpn:disconnect', async () => {
    await vpnController.disconnect()
    await panelController.loadNodes()
    return { status: vpnController.getStatus(), proxyState: panelController.getProxyState() }
  })
  ipcMain.handle('vpn:toggle', async () => {
    const selectedMap = panelController.getSelectedMap()
    const status = await vpnController.toggle(selectedMap)
    if (status.running) {
      await panelController.applySelectionToCore()
    }
    await panelController.loadNodes()
    return { status, proxyState: panelController.getProxyState() }
  })
  ipcMain.handle('vpn:getTraffic', () => vpnController.getTraffic())
  ipcMain.handle('vpn:getProxyMode', () => vpnController.getProxyMode())
  ipcMain.handle('vpn:setProxyMode', async (_, mode: 'rule' | 'global') => {
    await vpnController.setProxyMode(mode)
    await panelController.onProxyModeChanged(mode)
    return vpnController.getProxyMode()
  })
  ipcMain.handle('vpn:getTunMode', () => vpnController.getTunMode())
  ipcMain.handle('vpn:getTunStatus', () => vpnController.getTunStatus())
  ipcMain.handle('vpn:checkTunAdminReady', () => vpnController.checkTunAdminReady())
  ipcMain.handle('vpn:setTunMode', async (_, enabled: boolean) => {
    await vpnController.setTunMode(enabled)
    return vpnController.getTunMode()
  })

  ipcMain.handle('panel:getSession', () => panelController.getSession())
  ipcMain.handle('panel:getBootstrapStatus', () => panelController.getBootstrapStatus())
  ipcMain.handle('panel:startBootstrapProxy', () => panelController.startBootstrapProxy())
  ipcMain.handle('panel:stopBootstrapProxy', () => panelController.stopBootstrapProxy())
  ipcMain.handle('panel:reloadRemoteConfig', () => panelController.reloadRemoteConfig())
  ipcMain.handle('panel:getNodes', () => panelController.getNodes())
  ipcMain.handle('panel:getProxyState', () => panelController.getProxyState())
  ipcMain.handle('panel:getTrafficQuota', () => panelController.getTrafficQuota())
  ipcMain.handle(
    'panel:login',
    async (
      _,
      payload: { email: string; password: string; apiBaseUrl?: string; rememberLogin?: boolean }
    ) =>
      panelController.login(
        payload.email,
        payload.password,
        payload.apiBaseUrl,
        payload.rememberLogin !== false
      )
  )
  ipcMain.handle(
    'panel:register',
    async (
      _,
      payload: { email: string; password: string; inviteCode?: string; emailCode?: string }
    ) => panelController.register(payload.email, payload.password, payload)
  )
  ipcMain.handle('panel:getGuestConfig', () => panelController.getGuestConfig())
  ipcMain.handle(
    'panel:sendEmailVerify',
    async (_, payload: { email: string; isForgetPassword?: boolean }) =>
      panelController.sendEmailVerify(payload.email, payload.isForgetPassword === true)
  )
  ipcMain.handle('panel:logout', () => panelController.logout())
  ipcMain.handle('panel:refresh', async () => {
    await panelController.refreshSubscribe(true)
    return { session: panelController.getSession(), proxyState: panelController.getProxyState() }
  })
  ipcMain.handle('panel:syncAccount', () => panelController.syncAccount())
  ipcMain.handle('panel:selectNode', async (_, payload: { name: string; groupName?: string }) => {
    return panelController.selectNode(payload.name, payload.groupName)
  })
  ipcMain.handle('panel:setActiveGroup', async (_, groupName: string) =>
    panelController.setActiveGroup(groupName)
  )
  ipcMain.handle('panel:delayTest', async (_, groupName?: string) =>
    panelController.delayTest(groupName)
  )
  ipcMain.handle('panel:delayTestNode', async (_, payload: { nodeName: string; groupName?: string }) =>
    panelController.delayTestNode(payload.nodeName, payload.groupName)
  )
  ipcMain.handle('panel:getUserInfo', () => panelController.getUserInfo())
  ipcMain.handle('panel:getAppConfig', () => panelController.getPublicAppConfig())
  ipcMain.handle('panel:getSupportUrl', () => panelController.getSupportUrl())
  ipcMain.handle('panel:fetchInviteCodes', () => panelController.fetchInviteCodes())
  ipcMain.handle('panel:generateInviteCode', () => panelController.generateInviteCode())
  ipcMain.handle('panel:getUserCommConfig', () => panelController.getUserCommConfig())
  ipcMain.handle('panel:transferCommission', async (_, amountCents: number) =>
    panelController.transferCommission(amountCents)
  )
  ipcMain.handle('panel:withdrawCommission', async (_, payload: { method: string; account: string }) =>
    panelController.withdrawCommission(payload.method, payload.account)
  )
  ipcMain.handle('panel:getPopupNotice', async (_, force?: boolean) =>
    panelController.getPopupNotice(force === true)
  )
  ipcMain.handle('panel:getLatestNotice', () => panelController.getLatestNotice())
  ipcMain.handle('panel:fetchNotices', () => panelController.fetchNotices())
  ipcMain.handle('panel:isNoticeEnabled', () => panelController.isNoticeEnabled())
  ipcMain.handle('panel:fetchPlans', () => panelController.fetchPlans())
  ipcMain.handle('panel:fetchOrders', () => panelController.fetchOrders())
  ipcMain.handle('panel:verifyCoupon', async (_, payload: { code: string; planId: number }) =>
    panelController.verifyCoupon(payload.code, payload.planId)
  )
  ipcMain.handle('panel:createOrder', async (_, payload: { period: string; planId: number; couponCode?: string }) =>
    panelController.createOrder(payload.period, payload.planId, payload.couponCode)
  )
  ipcMain.handle('panel:getPaymentMethods', () => panelController.getPaymentMethods())
  ipcMain.handle('panel:checkoutOrder', async (_, payload: { tradeNo: string; method: string }) =>
    panelController.checkoutOrder(payload.tradeNo, payload.method)
  )
  ipcMain.handle('panel:checkOrderStatus', async (_, tradeNo: string) =>
    panelController.checkOrderStatus(tradeNo)
  )
  ipcMain.handle('panel:cancelOrder', async (_, tradeNo: string) => panelController.cancelOrder(tradeNo))
  ipcMain.handle('panel:completePayment', async (_, tradeNo: string) =>
    panelController.completePayment(tradeNo)
  )
}

app.whenReady().then(async () => {
  registerIpc()
  syncAutoLaunchOnStartup()

  const supportSession = session.fromPartition('persist:support')
  supportSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(
      permission === 'media' ||
        permission === 'notifications' ||
        permission === 'fullscreen' ||
        permission === 'pointerLock'
    )
  })

  coreService.on('event', (data) => {
    try {
      appendCoreEvent(data as CoreEvent)
      broadcastCoreEvent(data)
    } catch (err) {
      console.error('[core:event]', err)
    }
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  void vpnController.shutdown()
})
