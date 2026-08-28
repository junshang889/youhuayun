import type { Order } from '@shared/types/commerce'
import { formatOrderAmount } from './commerce-display'

const ORDER_STATUS: Record<number, string> = {
  0: '待支付',
  1: '开通中',
  2: '已取消',
  3: '已完成',
  4: '已折抵'
}

/** 面板返回的「已有未完成订单」类错误 */
export function isPendingOrderConflictError(message: string): boolean {
  const text = message.trim()
  if (!text) return false
  return /未付款|未支付|开通中|待支付|已有.*订单|重复.*订单|稍后再试|将其取消|pending.*order|unpaid/i.test(
    text
  )
}

/** 会阻塞新下单的订单：待支付或开通中 */
export function getBlockingOrders(orders: Order[]): Order[] {
  return orders
    .filter((o) => o.status === 0 || o.status === 1)
    .sort((a, b) => b.created_at - a.created_at)
}

export function orderStatusLabel(status: number): string {
  return ORDER_STATUS[status] ?? `状态 ${status}`
}

export function formatBlockingOrderSummary(order: Order): string {
  const planName = order.plan?.name ?? (order.plan_id != null ? `套餐 #${order.plan_id}` : '未知套餐')
  const amount = formatOrderAmount(order, order.plan, order.period)
  const status = orderStatusLabel(order.status)
  return `${planName} · ${status} · ${amount} · 订单号 ${order.trade_no}`
}

/** 重复订单冲突时的友好提示（不暴露 API / IPC 原文） */
export function formatPendingOrderConflictMessage(blocking: Order[]): {
  title: string
  hint: string
} {
  if (blocking.length === 0) {
    return {
      title: '无法创建新订单',
      hint: '您有未完成的订单，请前往「商城 → 订单」完成支付或取消后再试。'
    }
  }
  if (blocking.length === 1) {
    return {
      title: '无法创建新订单',
      hint: '您有一笔待处理订单，请先完成支付或取消后再购买。'
    }
  }
  return {
    title: '无法创建新订单',
    hint: `您有 ${blocking.length} 笔待处理订单，请先完成支付或取消后再购买。`
  }
}
