import type { Order, Plan } from '@shared/types/commerce'

export function formatCents(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`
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
