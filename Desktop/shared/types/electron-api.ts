import type { BootstrapStatus } from '@shared/types/bootstrap'
import type { PanelSession, ProxyNode, ProxyState, TrafficQuota, UserNotice, PublicAppConfig, UpdateInfo } from '@shared/types/panel'
import type {
  CheckoutResult,
  CouponResult,
  Order,
  PaymentMethod,
  Plan,
  UserInfo
} from '@shared/types/commerce'
import type { GuestConfig } from '@shared/types/guest-config'

export type { PanelSession, ProxyNode, ProxyState, TrafficQuota, Plan, Order, PaymentMethod, CheckoutResult, BootstrapStatus, UpdateInfo }

export interface VpnStatus {
  coreReady: boolean
  running: boolean
  message: string
}

export interface TrafficSnapshot {
  up: number
  down: number
}

export interface VpnToggleResult {
  status: VpnStatus
  proxyState: ProxyState
}

export interface TunStatus {
  /** 用户开关偏好 */
  enabled: boolean
  /** 是否真正生效（Helper 就绪 + 已授权） */
  active: boolean
  /** Helper 虚拟网卡组件是否就绪 */
  adminReady: boolean
}

export interface AppSettings {
  autoLaunch: boolean
  keepProxy: boolean
}

export interface ProxyPorts {
  httpPort: number
  socksPort: number
}

export interface AppLogEntry {
  level: string
  payload: string
  dateTime: string
}

export interface BackendReadyPayload {
  session: PanelSession
  proxyState: ProxyState
  vpnStatus: VpnStatus
}

export interface ElectronAPI {
  app: {
    getPlatform: () => NodeJS.Platform
    getVersion: () => Promise<string>
    checkUpdate: () => Promise<UpdateInfo | null>
    openExternal: (url: string) => Promise<void>
    openSupport: () => Promise<void>
    openSupportModal: (url: string) => Promise<void>
    getSettings: () => Promise<AppSettings>
    setAutoLaunch: (enabled: boolean) => Promise<AppSettings>
    setKeepProxy: (enabled: boolean) => Promise<AppSettings>
    getProxyPorts: () => Promise<ProxyPorts>
    getLogs: () => Promise<AppLogEntry[]>
    clearLogs: () => Promise<AppLogEntry[]>
    minimizeWindow: () => Promise<void>
    closeWindow: () => Promise<void>
    toggleMaximizeWindow: () => Promise<boolean>
    onBackendReady: (callback: (payload: BackendReadyPayload) => void) => () => void
  }
  vpn: {
    getStatus: () => Promise<VpnStatus>
    connect: () => Promise<VpnToggleResult>
    disconnect: () => Promise<VpnToggleResult>
    toggle: () => Promise<VpnToggleResult>
    getTraffic: () => Promise<TrafficSnapshot>
    getProxyMode: () => Promise<'rule' | 'global'>
    setProxyMode: (mode: 'rule' | 'global') => Promise<'rule' | 'global'>
    getTunMode: () => Promise<boolean>
    getTunStatus: () => Promise<TunStatus>
    checkTunAdminReady: () => Promise<boolean>
    setTunMode: (enabled: boolean) => Promise<boolean>
    onStatus: (callback: (status: VpnStatus) => void) => () => void
    onEvent: (callback: (event: unknown) => void) => () => void
  }
  panel: {
    getSession: () => Promise<PanelSession>
    getNodes: () => Promise<ProxyNode[]>
    getProxyState: () => Promise<ProxyState>
    getTrafficQuota: () => Promise<TrafficQuota>
    login: (email: string, password: string, apiBaseUrl?: string, rememberLogin?: boolean) => Promise<{
      session: PanelSession
      proxyState: ProxyState
    }>
    register: (
      email: string,
      password: string,
      options?: { inviteCode?: string; emailCode?: string }
    ) => Promise<{ session: PanelSession; proxyState: ProxyState }>
    getGuestConfig: () => Promise<GuestConfig>
    sendEmailVerify: (email: string, isForgetPassword?: boolean) => Promise<void>
    logout: () => Promise<PanelSession>
    refresh: () => Promise<{ session: PanelSession; proxyState: ProxyState }>
    syncAccount: () => Promise<PanelSession>
    selectNode: (name: string, groupName?: string) => Promise<ProxyState>
    setActiveGroup: (groupName: string) => Promise<ProxyState>
    delayTest: (groupName?: string) => Promise<ProxyState>
    delayTestNode: (nodeName: string, groupName?: string) => Promise<ProxyState>
    getUserInfo: () => Promise<UserInfo>
    getPopupNotice: (force?: boolean) => Promise<UserNotice | null>
    getLatestNotice: () => Promise<UserNotice | null>
    fetchNotices: () => Promise<UserNotice[]>
    isNoticeEnabled: () => Promise<boolean>
    fetchPlans: () => Promise<Plan[]>
    fetchOrders: () => Promise<Order[]>
    verifyCoupon: (code: string, planId: number) => Promise<CouponResult>
    createOrder: (period: string, planId: number, couponCode?: string) => Promise<Order>
    getPaymentMethods: () => Promise<PaymentMethod[]>
    checkoutOrder: (tradeNo: string, method: string) => Promise<CheckoutResult>
    checkOrderStatus: (tradeNo: string) => Promise<number>
    cancelOrder: (tradeNo: string) => Promise<void>
    completePayment: (tradeNo: string) => Promise<PanelSession>
    getAppConfig: () => Promise<PublicAppConfig>
    getSupportUrl: () => Promise<string | null>
    fetchInviteCodes: () => Promise<InviteData>
    generateInviteCode: () => Promise<void>
    getUserCommConfig: () => Promise<UserCommConfig>
    transferCommission: (amountCents: number) => Promise<void>
    withdrawCommission: (method: string, account: string) => Promise<void>
    getBootstrapStatus: () => Promise<BootstrapStatus>
    startBootstrapProxy: () => Promise<BootstrapStatus>
    stopBootstrapProxy: () => Promise<BootstrapStatus>
    reloadRemoteConfig: () => Promise<BootstrapStatus>
    onSession: (callback: (session: PanelSession) => void) => () => void
    onProxyState: (callback: (state: ProxyState) => void) => () => void
  }
}
