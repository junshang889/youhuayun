import type { CheckoutResult, Plan, PlanPeriodOption, Order, PaymentMethod } from '@shared/types/commerce'
import { normalizeCheckoutDisplay } from '@shared/utils/payment-display'

const PERIOD_LABELS: Record<string, string> = {
  month_price: '月付',
  quarter_price: '季付',
  half_year_price: '半年付',
  year_price: '年付',
  two_year_price: '两年付',
  three_year_price: '三年付',
  onetime_price: '一次性',
  reset_price: '重置流量'
}

export function formatCents(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`
}

export function planPeriodOptions(plan: Plan): PlanPeriodOption[] {
  const opts: PlanPeriodOption[] = []
  const entries: [string, number | undefined][] = [
    ['month_price', plan.month_price],
    ['quarter_price', plan.quarter_price],
    ['half_year_price', plan.half_year_price],
    ['year_price', plan.year_price],
    ['two_year_price', plan.two_year_price],
    ['three_year_price', plan.three_year_price],
    ['onetime_price', plan.onetime_price],
    ['reset_price', plan.reset_price]
  ]
  for (const [key, price] of entries) {
    if (price != null && price > 0) {
      opts.push({ key, label: PERIOD_LABELS[key] ?? key, price })
    }
  }
  return opts
}

export function orderStatusText(status: number): string {
  return (
    {
      0: '待支付',
      1: '开通中',
      2: '已取消',
      3: '已完成',
      4: '已折抵'
    }[status] ?? `状态 ${status}`
  )
}

export function orderTypeText(type?: number): string {
  if (type == null) return ''
  return ({ 1: '新购', 2: '续费', 3: '升级' }[type] ?? '') 
}

export function parseCheckoutResult(raw: unknown): CheckoutResult {
  const normalized = normalizeCheckoutValue(raw)

  if (normalized === true) return { isSuccess: true }

  if (typeof normalized === 'string') {
    const v = normalized.trim()
    if (!v) return { isSuccess: false }
    return normalizeCheckoutDisplay(
      /^https?:\/\//i.test(v) ? { isSuccess: false, paymentUrl: v } : { isSuccess: false, qrCode: v }
    )
  }

  if (!normalized || typeof normalized !== 'object') return { isSuccess: false }
  const map = normalized as Record<string, unknown>

  const type = extractCheckoutType(map)
  if (type === -1 || map.data === true || map.success === true) {
    return { isSuccess: true }
  }

  if (type === 0) {
    const qr = extractQrValue(map)
    if (qr) return normalizeCheckoutDisplay({ isSuccess: false, qrCode: qr })
  }

  const url = extractPaymentUrl(map)
  if (url) return normalizeCheckoutDisplay({ isSuccess: false, paymentUrl: url })

  const qr = extractQrValue(map)
  if (qr) return normalizeCheckoutDisplay({ isSuccess: false, qrCode: qr })

  return { isSuccess: false }
}

function normalizeCheckoutValue(value: unknown): unknown {
  if (value == null) return value
  if (Array.isArray(value)) return value.map(normalizeCheckoutValue)
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = normalizeCheckoutValue(v)
    }
    return out
  }
  return value
}

function extractCheckoutType(map: Record<string, unknown>): number | undefined {
  const t = map.type
  if (typeof t === 'number') return t
  if (typeof t === 'string') {
    const n = Number(t)
    return Number.isFinite(n) ? n : undefined
  }
  const data = map.data
  if (data && typeof data === 'object') {
    return extractCheckoutType(data as Record<string, unknown>)
  }
  return undefined
}

const PAYMENT_URL_KEYS = [
  'url',
  'payment_url',
  'checkout_url',
  'pay_url',
  'link',
  'redirect',
  'redirect_url'
]

const QR_KEYS = [
  'qrcode',
  'qr_code',
  'qrCode',
  'code_url',
  'codeUrl',
  'payment_code',
  'paymentCode',
  'pay_qrcode',
  'payQrCode',
  'img',
  'image',
  'image_url',
  'imageUrl'
]

function extractStringFromKeys(map: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const v = map[key]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return undefined
}

function extractPaymentUrl(value: unknown, depth = 0): string | undefined {
  if (depth > 3) return undefined
  if (typeof value === 'string') {
    const t = value.trim()
    return t || undefined
  }
  if (!value || typeof value !== 'object') return undefined
  const map = value as Record<string, unknown>
  const direct = extractStringFromKeys(map, PAYMENT_URL_KEYS)
  if (direct) return direct
  return extractPaymentUrl(map.data, depth + 1)
}

function extractQrValue(value: unknown, depth = 0): string | undefined {
  if (depth > 3) return undefined
  if (typeof value === 'string') {
    const t = value.trim()
    return t || undefined
  }
  if (!value || typeof value !== 'object') return undefined
  const map = value as Record<string, unknown>
  const qr = extractStringFromKeys(map, QR_KEYS)
  if (qr) return qr
  const url = extractStringFromKeys(map, PAYMENT_URL_KEYS)
  if (url) return url
  return extractQrValue(map.data, depth + 1)
}

export function planTrafficLabel(gb: number): string {
  if (gb <= 0) return '不限'
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`
  return `${gb} GB`
}

export function orderPayAmount(
  order: Order,
  plan?: Plan | null,
  period?: string
): number | undefined {
  const actual = order.actual_amount
  const total = order.total_amount
  if (actual != null && actual >= 0) return actual
  if (total != null && total >= 0) return total
  if (plan && period) {
    const price = plan[period as keyof Plan]
    if (typeof price === 'number' && price >= 0) return price
  }
  return undefined
}

export function formatOrderAmount(order: Order, plan?: Plan | null, period?: string): string {
  const cents = orderPayAmount(order, plan, period)
  if (cents == null) return '—'
  return formatCents(cents)
}

export function paymentMethodKey(method: PaymentMethod): string {
  return String(method.id)
}
