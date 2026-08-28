import type { Plan } from '@shared/types/commerce'

export const PERIOD_LABELS: Record<string, string> = {
  month_price: '月付',
  quarter_price: '季付',
  half_year_price: '半年付',
  year_price: '年付',
  two_year_price: '两年付',
  three_year_price: '三年付',
  onetime_price: '一次性',
  reset_price: '重置流量'
}

/** 卡片展示用：与 Flutter PlanCard 一致，取第一个可用周期价（不含 reset） */
const DISPLAY_PERIOD_ORDER = [
  'month_price',
  'quarter_price',
  'half_year_price',
  'year_price',
  'two_year_price',
  'three_year_price',
  'onetime_price'
] as const

export function formatCents(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`
}

export function planDisplayPrice(plan: Plan): { key: string; label: string; price: number } | null {
  for (const key of DISPLAY_PERIOD_ORDER) {
    const price = plan[key]
    if (price != null && price > 0) {
      return { key, label: PERIOD_LABELS[key] ?? key, price }
    }
  }
  return null
}

/** 购买流程可选周期（含重置流量） */
export function planPurchasePeriods(plan: Plan): { key: string; label: string; price: number }[] {
  const keys = [...DISPLAY_PERIOD_ORDER, 'reset_price'] as const
  return keys
    .map((key) => ({ key, price: plan[key] }))
    .filter((e): e is { key: string; price: number } => e.price != null && e.price > 0)
    .map(({ key, price }) => ({ key, label: PERIOD_LABELS[key] ?? key, price }))
}

/** 按固定周期过滤（如仅 reset_price） */
export function planPeriodsForPurchase(
  plan: Plan,
  fixedPeriod?: string
): { key: string; label: string; price: number }[] {
  const all = planPurchasePeriods(plan)
  if (!fixedPeriod) return all
  return all.filter((p) => p.key === fixedPeriod)
}
