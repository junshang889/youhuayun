import axios, { type AxiosInstance, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'
import type {
  CheckoutResult,
  CouponResult,
  Order,
  PaymentMethod,
  Plan,
  UserInfo
} from '@shared/types/commerce'
import type { InviteCode, InviteData, UserCommConfig } from '@shared/types/invite'
import type { GuestConfig } from '@shared/types/guest-config'
import { EMPTY_GUEST_CONFIG, parseGuestConfig } from '@shared/types/guest-config'
import type { UserNotice, UserSubscribe } from '@shared/types/panel'
import { axiosDirectConfig, axiosExtraConfig } from '../utils/http'
import { axiosRouteConfigs, buildAgentConfig } from '../utils/http-route'
import { formatNetworkError, formatUserErrorMessage } from '@shared/utils/error-message'

type RetryConfig = InternalAxiosRequestConfig & { __directRetry?: boolean }

function isProxyRefused(err: unknown): boolean {
  return (err as NodeJS.ErrnoException)?.code === 'ECONNREFUSED'
}

function num(v: unknown): number | undefined {
  if (v == null) return undefined
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const s = v.trim().replace(/,/g, '')
    if (!s) return undefined
    const n = Number(s)
    return Number.isFinite(n) ? n : undefined
  }
  return undefined
}

function str(v: unknown): string | undefined {
  if (v == null) return undefined
  const s = String(v).trim()
  return s || undefined
}

function mapPlan(raw: Record<string, unknown>): Plan {
  return {
    id: num(raw.id) ?? 0,
    group_id: num(raw.group_id) ?? 0,
    transfer_enable: num(raw.transfer_enable) ?? 0,
    name: str(raw.name) ?? '',
    show: num(raw.show) ?? 0,
    sort: num(raw.sort),
    renew: num(raw.renew) ?? 0,
    content: str(raw.content) ?? '',
    month_price: num(raw.month_price),
    quarter_price: num(raw.quarter_price),
    half_year_price: num(raw.half_year_price),
    year_price: num(raw.year_price),
    two_year_price: num(raw.two_year_price),
    three_year_price: num(raw.three_year_price),
    onetime_price: num(raw.onetime_price),
    reset_price: num(raw.reset_price),
    reset_traffic_method: num(raw.reset_traffic_method),
    capacity_limit: num(raw.capacity_limit),
    speed_limit: num(raw.speed_limit),
    device_limit: num(raw.device_limit)
  }
}

function mapOrder(raw: Record<string, unknown>): Order {
  const planRaw = raw.plan
  const actual =
    num(raw.actual_amount) ?? num(raw.actualAmount) ?? num(raw.pay_amount) ?? num(raw.payAmount)
  const total = num(raw.total_amount) ?? num(raw.totalAmount) ?? num(raw.amount)
  return {
    trade_no: str(raw.trade_no) ?? str(raw.tradeNo) ?? '',
    status: num(raw.status) ?? 0,
    actual_amount: actual ?? total,
    total_amount: total ?? actual,
    balance_amount: num(raw.balance_amount) ?? num(raw.balanceAmount),
    created_at: num(raw.created_at) ?? num(raw.createdAt) ?? 0,
    updated_at: num(raw.updated_at) ?? num(raw.updatedAt),
    plan_id: num(raw.plan_id) ?? num(raw.planId),
    type: num(raw.type),
    period: str(raw.period),
    plan: planRaw && typeof planRaw === 'object' ? mapPlan(planRaw as Record<string, unknown>) : undefined
  }
}

export interface LoginResult {
  authData: string
  token: string
  isAdmin: boolean
}

export class PanelApi {
  private readonly client: AxiosInstance
  private authData: string | null = null
  private readonly panelType: 'v2board' | 'xboard'
  private readonly origin: string
  private proxyUrl: string | null = null
  private fallbackProxyUrl: string | null = null

  constructor(baseUrl: string, panelType: 'v2board' | 'xboard' = 'v2board') {
    this.panelType = panelType
    this.origin = new URL(baseUrl.replace(/\/+$/, '') + '/').origin
    this.client = axios.create({
      baseURL: baseUrl.replace(/\/+$/, ''),
      timeout: 20_000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      ...this.buildTransportConfig()
    })
    this.client.interceptors.request.use((cfg) => {
      if (this.authData) cfg.headers.Authorization = this.authData
      return cfg
    })
    this.client.interceptors.response.use(undefined, async (error) => {
      const cfg = error.config as RetryConfig | undefined
      if (!cfg || cfg.__directRetry || !isProxyRefused(error)) {
        return Promise.reject(error)
      }
      cfg.__directRetry = true
      Object.assign(cfg, axiosDirectConfig())
      return this.client.request(cfg)
    })
  }

  setProxyUrl(url: string | null): void {
    this.proxyUrl = url?.trim() || null
    Object.assign(this.client.defaults, this.buildTransportConfig())
  }

  setFallbackProxyUrl(url: string | null): void {
    this.fallbackProxyUrl = url?.trim() || null
  }

  private buildTransportConfig(): AxiosRequestConfig {
    if (this.proxyUrl) return buildAgentConfig(this.proxyUrl)
    return axiosExtraConfig()
  }

  private async requestWithFallback<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn()
    } catch (err) {
      const fallback = this.fallbackProxyUrl
      if (!fallback || this.proxyUrl) throw err
      const prev = this.proxyUrl
      this.setProxyUrl(fallback)
      try {
        return await fn()
      } finally {
        this.setProxyUrl(prev)
      }
    }
  }

  setAuthData(auth: string | null): void {
    this.authData = auth
  }

  private apiError(res: { data?: { message?: string } }, fallback: string): Error {
    return new Error(formatUserErrorMessage(res.data?.message ?? fallback, fallback))
  }

  private axiosError(err: unknown, fallback: string): Error {
    return new Error(formatNetworkError(err, fallback))
  }

  private parseLoginResult(data: Record<string, unknown>): LoginResult {
    const authData = String(data.auth_data ?? data.token ?? '')
    if (!authData) {
      throw new Error('登录响应格式错误')
    }
    this.authData = authData
    return {
      authData,
      token: String(data.token ?? ''),
      isAdmin: Boolean(data.is_admin)
    }
  }

  async login(email: string, password: string): Promise<LoginResult> {
    try {
      const res = await this.client.post('/passport/auth/login', { email, password })
      const data = res.data?.data
      if (!data || typeof data !== 'object') {
        throw this.apiError(res, '登录失败')
      }
      return this.parseLoginResult(data as Record<string, unknown>)
    } catch (err) {
      throw this.axiosError(err, '登录失败')
    }
  }

  async getGuestConfig(): Promise<GuestConfig> {
    try {
      const res = await this.client.get('/guest/comm/config')
      const data = res.data?.data
      if (data && typeof data === 'object') {
        return parseGuestConfig(data as Record<string, unknown>)
      }
      return EMPTY_GUEST_CONFIG
    } catch {
      return EMPTY_GUEST_CONFIG
    }
  }

  async sendEmailVerify(email: string, isForgetPassword = false): Promise<void> {
    try {
      const data =
        this.panelType === 'xboard'
          ? { email, isForgetPassword: isForgetPassword ? 1 : 0 }
          : { email, isForgetPassword }
      await this.client.post('/passport/comm/sendEmailVerify', data)
    } catch (err) {
      throw this.axiosError(err, '发送验证码失败')
    }
  }

  async register(
    email: string,
    password: string,
    options?: { inviteCode?: string; emailCode?: string }
  ): Promise<LoginResult> {
    try {
      const body: Record<string, unknown> = { email, password }
      const inviteCode = options?.inviteCode?.trim()
      const emailCode = options?.emailCode?.trim()
      if (inviteCode) body.invite_code = inviteCode
      if (emailCode) body.email_code = emailCode

      const res = await this.client.post('/passport/auth/register', body)
      const data = res.data?.data
      if (!data || typeof data !== 'object') {
        throw this.apiError(res, '注册失败')
      }
      return this.parseLoginResult(data as Record<string, unknown>)
    } catch (err) {
      throw this.axiosError(err, '注册失败')
    }
  }

  async getUserInfo(): Promise<UserInfo> {
    const res = await this.client.get('/user/info')
    const data = res.data?.data ?? {}
    return {
      email: str(data.email),
      balance: num(data.balance),
      commission_balance: num(data.commission_balance)
    }
  }

  async getSubscribe(): Promise<UserSubscribe> {
    const res = await this.client.get('/user/getSubscribe')
    const data = res.data?.data
    if (!data) throw this.apiError(res, '获取订阅失败')
    return {
      plan_id: num(data.plan_id),
      expired_at: num(data.expired_at),
      u: num(data.u),
      d: num(data.d),
      transfer_enable: num(data.transfer_enable),
      subscribe_url: str(data.subscribe_url),
      email: str(data.email),
      plan: data.plan as UserSubscribe['plan']
    }
  }

  async fetchPlans(): Promise<Plan[]> {
    const res = await this.client.get('/user/plan/fetch')
    const list = res.data?.data
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => item && typeof item === 'object')
      .map((item) => mapPlan(item as Record<string, unknown>))
      .filter((p) => p.show !== 0 && p.name)
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
  }

  async verifyCoupon(code: string, planId: number): Promise<CouponResult> {
    const res = await this.client.post('/user/coupon/check', { code, plan_id: planId })
    const data = res.data?.data ?? {}
    return {
      id: num(data.id),
      name: str(data.name),
      type: num(data.type),
      value: num(data.value)
    }
  }

  async saveOrder(period: string, planId: number, couponCode?: string): Promise<string> {
    try {
      const body: Record<string, unknown> = { period, plan_id: planId }
      if (couponCode?.trim()) body.coupon_code = couponCode.trim()
      const res = await this.client.post('/user/order/save', body)
      const tradeNo = res.data?.data
      if (!tradeNo) throw this.apiError(res, '创建订单失败')
      return String(tradeNo)
    } catch (err) {
      throw this.axiosError(err, '创建订单失败')
    }
  }

  async getOrderDetail(tradeNo: string): Promise<Order> {
    const res = await this.client.get('/user/order/detail', { params: { trade_no: tradeNo } })
    const data = res.data?.data
    if (!data) throw this.apiError(res, '订单不存在')
    return mapOrder(data as Record<string, unknown>)
  }

  async fetchOrders(): Promise<Order[]> {
    const res = await this.client.get('/user/order/fetch')
    const list = res.data?.data
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => item && typeof item === 'object')
      .map((item) => mapOrder(item as Record<string, unknown>))
      .sort((a, b) => b.created_at - a.created_at)
  }

  async getPaymentMethods(): Promise<PaymentMethod[]> {
    const res = await this.client.get('/user/order/getPaymentMethod')
    const list = res.data?.data
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
        const raw = item as Record<string, unknown>
        return {
          id: num(raw.id) ?? 0,
          name: str(raw.name) ?? '',
          payment: str(raw.payment) ?? str(raw.name) ?? '',
          icon: str(raw.icon),
          handling_fee_fixed: num(raw.handling_fee_fixed),
          handling_fee_percent: num(raw.handling_fee_percent)
        }
      })
  }

  async checkoutOrder(tradeNo: string, method: string): Promise<CheckoutResult> {
    const headers: Record<string, string> = {}
    if (this.panelType === 'v2board') headers.Origin = this.origin

    try {
      const res = await this.client.post(
        '/user/order/checkout',
        { trade_no: tradeNo, method },
        { headers }
      )
      return parseCheckoutResult(res.data?.data ?? res.data)
    } catch (err) {
      console.error('[panel-api] checkoutOrder failed', { tradeNo, method, err })
      throw this.axiosError(err, '支付请求失败')
    }
  }

  async checkOrderStatus(tradeNo: string): Promise<number> {
    const res = await this.client.get('/user/order/check', { params: { trade_no: tradeNo } })
    return num(res.data?.data) ?? 0
  }

  async cancelOrder(tradeNo: string): Promise<void> {
    const headers =
      this.panelType === 'v2board'
        ? { 'Content-Type': 'application/x-www-form-urlencoded' }
        : undefined
    await this.client.post('/user/order/cancel', { trade_no: tradeNo }, { headers })
  }

  async getUserCommConfig(): Promise<UserCommConfig> {
    const res = await this.client.get('/user/comm/config')
    const data = res.data?.data ?? {}
    const methods = Array.isArray(data.withdraw_methods)
      ? (data.withdraw_methods as unknown[]).map(String)
      : []
    return {
      withdraw_methods: methods,
      currency: str(data.currency) ?? 'CNY',
      currency_symbol: str(data.currency_symbol) ?? '¥',
      withdraw_close: data.withdraw_close === true || data.withdraw_close === 1
    }
  }

  async fetchInviteCodes(): Promise<InviteData> {
    const res = await this.client.get('/user/invite/fetch')
    const raw = res.data?.data
    if (raw == null) {
      return {
        codes: [],
        stat: [],
        totalInvites: 0,
        totalEarned: 0,
        confirmingCommission: 0,
        commissionRate: 0,
        availableCommission: 0
      }
    }

    let codesRaw: unknown[] = []
    let stat: unknown[] = []

    if (Array.isArray(raw)) {
      codesRaw = raw
    } else if (typeof raw === 'object') {
      const data = raw as Record<string, unknown>
      if (Array.isArray(data.codes)) codesRaw = data.codes
      else if (Array.isArray(data.list)) codesRaw = data.list
      if (Array.isArray(data.stat)) stat = data.stat
      else if (Array.isArray(data.stats)) stat = data.stats
    }

    const codes: InviteCode[] = codesRaw
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
        const c = item as Record<string, unknown>
        const codeStr = str(c.code) ?? ''
        const id =
          num(c.id) ??
          (codeStr
            ? Math.abs(codeStr.split('').reduce((h, ch) => ((h << 5) - h + ch.charCodeAt(0)) | 0, 0))
            : 0)
        return {
          id,
          code: codeStr,
          status: num(c.status) ?? 0,
          pv: num(c.pv) ?? 0,
          created_at: num(c.created_at) ?? 0
        }
      })
      .filter((c) => c.code.length > 0)

    const toNum = (v: unknown): number => {
      if (v == null) return 0
      const n = Number(v)
      return Number.isFinite(n) ? n : 0
    }
    return {
      codes,
      stat,
      totalInvites: stat.length > 0 ? toNum(stat[0]) : 0,
      totalEarned: stat.length > 1 ? toNum(stat[1]) / 100 : 0,
      confirmingCommission: stat.length > 2 ? toNum(stat[2]) / 100 : 0,
      commissionRate: stat.length > 3 ? toNum(stat[3]) : 0,
      availableCommission: stat.length > 4 ? toNum(stat[4]) / 100 : 0
    }
  }

  async generateInviteCode(): Promise<void> {
    const save = async (method: 'get' | 'post') => {
      const res =
        method === 'get'
          ? await this.client.get('/user/invite/save')
          : await this.client.post('/user/invite/save')
      if (res.data?.data === false) throw this.apiError(res, '生成邀请码失败')
    }
    try {
      await save('get')
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      if (status === 404 || status === 405) {
        try {
          await save('post')
          return
        } catch (postErr) {
          throw this.axiosError(postErr, '生成邀请码失败')
        }
      }
      throw this.axiosError(err, '生成邀请码失败')
    }
  }

  async transferCommission(amountCents: number): Promise<void> {
    await this.client.post('/user/transfer', { transfer_amount: amountCents })
  }

  async withdrawCommission(method: string, account: string): Promise<void> {
    const payload = { withdraw_method: method, withdraw_account: account }
    const formHeaders =
      this.panelType === 'v2board'
        ? { 'Content-Type': 'application/x-www-form-urlencoded' }
        : undefined
    try {
      await this.client.post('/user/ticket/withdraw', payload, { headers: formHeaders })
    } catch (e) {
      const status = (e as { response?: { status?: number } })?.response?.status
      if (status === 404 || status === 405) {
        await this.client.post('/user/invite/withdraw', payload, { headers: formHeaders })
        return
      }
      throw e
    }
  }

  async getNotices(): Promise<UserNotice[]> {
    const res = await this.client.get('/user/notice/fetch')
    const list = res.data?.data
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => item && typeof item === 'object')
      .map((item) => {
        const raw = item as Record<string, unknown>
        return {
          id: num(raw.id) ?? 0,
          title: str(raw.title) ?? '',
          content: str(raw.content) ?? '',
          show: num(raw.show) ?? 0,
          imgUrl: str(raw.img_url),
          tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
          createdAt: num(raw.created_at) ?? 0,
          updatedAt: num(raw.updated_at) ?? 0
        }
      })
  }
}
