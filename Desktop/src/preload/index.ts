import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronAPI } from '@shared/types/electron-api'

const api: ElectronAPI = {
  app: {
    getPlatform: () => process.platform,
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    checkUpdate: () => ipcRenderer.invoke('app:checkUpdate'),
    openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
    openSupport: () => ipcRenderer.invoke('app:openSupport'),
    openSupportModal: (url) => ipcRenderer.invoke('app:openSupportModal', url),
    getSettings: () => ipcRenderer.invoke('app:getSettings'),
    setAutoLaunch: (enabled) => ipcRenderer.invoke('app:setAutoLaunch', enabled),
    setKeepProxy: (enabled) => ipcRenderer.invoke('app:setKeepProxy', enabled),
    getProxyPorts: () => ipcRenderer.invoke('app:getProxyPorts'),
    getLogs: () => ipcRenderer.invoke('app:getLogs'),
    clearLogs: () => ipcRenderer.invoke('app:clearLogs'),
    minimizeWindow: () => ipcRenderer.invoke('app:minimizeWindow'),
    closeWindow: () => ipcRenderer.invoke('app:closeWindow'),
    toggleMaximizeWindow: () => ipcRenderer.invoke('app:toggleMaximizeWindow'),
    onBackendReady: (callback) => {
      const handler = (_: unknown, data: Parameters<typeof callback>[0]) => callback(data)
      ipcRenderer.on('app:backendReady', handler)
      return () => ipcRenderer.removeListener('app:backendReady', handler)
    }
  },
  vpn: {
    getStatus: () => ipcRenderer.invoke('vpn:getStatus'),
    connect: () => ipcRenderer.invoke('vpn:connect'),
    disconnect: () => ipcRenderer.invoke('vpn:disconnect'),
    toggle: () => ipcRenderer.invoke('vpn:toggle'),
    getTraffic: () => ipcRenderer.invoke('vpn:getTraffic'),
    getProxyMode: () => ipcRenderer.invoke('vpn:getProxyMode'),
    setProxyMode: (mode) => ipcRenderer.invoke('vpn:setProxyMode', mode),
    getTunMode: () => ipcRenderer.invoke('vpn:getTunMode'),
    getTunStatus: () => ipcRenderer.invoke('vpn:getTunStatus'),
    checkTunAdminReady: () => ipcRenderer.invoke('vpn:checkTunAdminReady'),
    setTunMode: (enabled) => ipcRenderer.invoke('vpn:setTunMode', enabled),
    onStatus: (callback) => {
      const handler = (_: unknown, data: Parameters<typeof callback>[0]) => callback(data)
      ipcRenderer.on('vpn:status', handler)
      return () => ipcRenderer.removeListener('vpn:status', handler)
    },
    onEvent: (callback) => {
      const handler = (_: unknown, data: unknown) => callback(data)
      ipcRenderer.on('core:event', handler)
      return () => ipcRenderer.removeListener('core:event', handler)
    }
  },
  panel: {
    getSession: () => ipcRenderer.invoke('panel:getSession'),
    getNodes: () => ipcRenderer.invoke('panel:getNodes'),
    getProxyState: () => ipcRenderer.invoke('panel:getProxyState'),
    getTrafficQuota: () => ipcRenderer.invoke('panel:getTrafficQuota'),
    login: (email, password, apiBaseUrl, rememberLogin) =>
      ipcRenderer.invoke('panel:login', { email, password, apiBaseUrl, rememberLogin }),
    register: (email, password, options) =>
      ipcRenderer.invoke('panel:register', { email, password, ...options }),
    getGuestConfig: () => ipcRenderer.invoke('panel:getGuestConfig'),
    sendEmailVerify: (email, isForgetPassword) =>
      ipcRenderer.invoke('panel:sendEmailVerify', { email, isForgetPassword }),
    logout: () => ipcRenderer.invoke('panel:logout'),
    refresh: () => ipcRenderer.invoke('panel:refresh'),
    syncAccount: () => ipcRenderer.invoke('panel:syncAccount'),
    getBootstrapStatus: () => ipcRenderer.invoke('panel:getBootstrapStatus'),
    startBootstrapProxy: () => ipcRenderer.invoke('panel:startBootstrapProxy'),
    stopBootstrapProxy: () => ipcRenderer.invoke('panel:stopBootstrapProxy'),
    reloadRemoteConfig: () => ipcRenderer.invoke('panel:reloadRemoteConfig'),
    selectNode: (name, groupName) => ipcRenderer.invoke('panel:selectNode', { name, groupName }),
    setActiveGroup: (groupName) => ipcRenderer.invoke('panel:setActiveGroup', groupName),
    delayTest: (groupName) => ipcRenderer.invoke('panel:delayTest', groupName),
    delayTestNode: (nodeName, groupName) =>
      ipcRenderer.invoke('panel:delayTestNode', { nodeName, groupName }),
    getUserInfo: () => ipcRenderer.invoke('panel:getUserInfo'),
    getPopupNotice: (force) => ipcRenderer.invoke('panel:getPopupNotice', force),
    getLatestNotice: () => ipcRenderer.invoke('panel:getLatestNotice'),
    fetchNotices: () => ipcRenderer.invoke('panel:fetchNotices'),
    isNoticeEnabled: () => ipcRenderer.invoke('panel:isNoticeEnabled'),
    fetchPlans: () => ipcRenderer.invoke('panel:fetchPlans'),
    fetchOrders: () => ipcRenderer.invoke('panel:fetchOrders'),
    verifyCoupon: (code, planId) => ipcRenderer.invoke('panel:verifyCoupon', { code, planId }),
    createOrder: (period, planId, couponCode) =>
      ipcRenderer.invoke('panel:createOrder', { period, planId, couponCode }),
    getPaymentMethods: () => ipcRenderer.invoke('panel:getPaymentMethods'),
    checkoutOrder: (tradeNo, method) => ipcRenderer.invoke('panel:checkoutOrder', { tradeNo, method }),
    checkOrderStatus: (tradeNo) => ipcRenderer.invoke('panel:checkOrderStatus', tradeNo),
    cancelOrder: (tradeNo) => ipcRenderer.invoke('panel:cancelOrder', tradeNo),
    completePayment: (tradeNo) => ipcRenderer.invoke('panel:completePayment', tradeNo),
    getAppConfig: () => ipcRenderer.invoke('panel:getAppConfig'),
    getSupportUrl: () => ipcRenderer.invoke('panel:getSupportUrl'),
    fetchInviteCodes: () => ipcRenderer.invoke('panel:fetchInviteCodes'),
    generateInviteCode: () => ipcRenderer.invoke('panel:generateInviteCode'),
    getUserCommConfig: () => ipcRenderer.invoke('panel:getUserCommConfig'),
    transferCommission: (amountCents) => ipcRenderer.invoke('panel:transferCommission', amountCents),
    withdrawCommission: (method, account) =>
      ipcRenderer.invoke('panel:withdrawCommission', { method, account }),
    onSession: (callback) => {
      const handler = (_: unknown, data: Parameters<typeof callback>[0]) => callback(data)
      ipcRenderer.on('panel:session', handler)
      return () => ipcRenderer.removeListener('panel:session', handler)
    },
    onProxyState: (callback) => {
      const handler = (_: unknown, data: Parameters<typeof callback>[0]) => callback(data)
      ipcRenderer.on('panel:proxyState', handler)
      return () => ipcRenderer.removeListener('panel:proxyState', handler)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
