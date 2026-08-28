export interface CarouselItem {
  imageUrl: string
}

export interface AppConfig {
  authentication: string
  hosts: string[]
  /** OSS 自定义 API 路径前缀，如 /api/v1；反代改前缀时配置，不设置则用默认 */
  apiPrefix?: string
  panel_type: string
  noticeEnabled?: boolean
  hostSource?: string
  customer?: string
  chatType?: string
  chatLink?: string
  inviteLink?: string
  hasOnlineSupport?: boolean
  fallbackProxies?: string[]
  logoUrl?: string
  appDescription?: string
  updateUrl?: string
  exchange?: number
  trafficDetailsEnabled?: boolean
  onlineTicketEnabled?: boolean
  dnsTxtDomains?: string[]
  carousel?: CarouselItem[]
  campusHosts?: string[]
  preferEncrypt?: boolean
}

/** 前端可见的应用配置（不含敏感信息） */
export interface PublicAppConfig {
  brandName: string
  inviteLink: string
  hostSource: string
  /** 已解析的邀请链接前缀（含 InviteLink 或从 host_source/API 推导） */
  inviteLinkBase: string
  customer: string
  hasOnlineSupport: boolean
  logoUrl: string
  appDescription: string
  updateUrl: string
  exchangeEnabled: boolean
  trafficDetailsEnabled: boolean
  onlineTicketEnabled: boolean
  carousel: CarouselItem[]
}

export interface UpdateInfo {
  version: string
  body: string
  downloadUrl: string
  forceUpdate: boolean
}

export interface UserNotice {
  id: number
  title: string
  content: string
  show: number
  imgUrl?: string
  tags: string[]
  createdAt: number
  updatedAt: number
}

export interface UserSubscribe {
  plan_id?: number
  expired_at?: number
  u?: number
  d?: number
  transfer_enable?: number
  subscribe_url?: string
  email?: string
  plan?: { name?: string }
}

export interface PanelSession {
  isLoggedIn: boolean
  email?: string
  authData?: string
  subscribe?: UserSubscribe
  apiBaseUrl?: string
  brandName?: string
  error?: string
}

export interface ProxyNode {
  name: string
  type: string
  delay?: number
  selected?: boolean
}

export interface ProxyGroup {
  name: string
  type: string
  nodes: ProxyNode[]
  now?: string
  testUrl?: string
}

export interface DelayTestState {
  running: boolean
  done: number
  total: number
  testingNodes: string[]
}

export interface ProxyState {
  groups: ProxyGroup[]
  activeGroup: string
  nodes: ProxyNode[]
  selectedNode?: string
  source: 'yaml' | 'core' | 'none'
  delayTest?: DelayTestState
}

export interface TrafficQuota {
  usedBytes: number
  totalBytes: number
  usedLabel: string
  totalLabel: string
  percent: number
}
