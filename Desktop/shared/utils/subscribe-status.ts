import type { UserSubscribe } from '../types/panel'

/** 与 Clients UserState.isExpired / user_subscribe 对齐 */
export function isSubscribeExpired(sub?: UserSubscribe | null): boolean {
  if (!sub) return false
  if (sub.plan_id == null) return true
  if (sub.expired_at == null) return false
  return sub.expired_at * 1000 < Date.now()
}

export function getUsedTrafficBytes(sub?: UserSubscribe | null): number {
  if (!sub) return 0
  return (sub.u ?? 0) + (sub.d ?? 0)
}

/** 套餐未到期但流量已用尽 */
export function isTrafficExhausted(sub?: UserSubscribe | null): boolean {
  if (!sub || isSubscribeExpired(sub)) return false
  const cap = sub.transfer_enable ?? 0
  if (cap <= 0) return false
  return getUsedTrafficBytes(sub) >= cap
}

export type SubscribeAlertKind = 'expired' | 'traffic'

export function resolveSubscribeAlert(sub?: UserSubscribe | null): SubscribeAlertKind | null {
  if (!sub) return null
  if (isSubscribeExpired(sub)) return 'expired'
  if (isTrafficExhausted(sub)) return 'traffic'
  return null
}

export function subscribeAlertKey(sub: UserSubscribe, kind: SubscribeAlertKind): string {
  if (kind === 'expired') {
    return `expired:${sub.plan_id ?? 0}:${sub.expired_at ?? 0}`
  }
  return `traffic:${sub.plan_id ?? 0}:${sub.u ?? 0}:${sub.d ?? 0}:${sub.transfer_enable ?? 0}`
}
