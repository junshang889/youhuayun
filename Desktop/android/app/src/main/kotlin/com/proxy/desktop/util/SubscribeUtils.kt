package com.proxy.desktop.util

import com.proxy.desktop.data.models.UserSubscribe

/** 对齐 Desktop/shared/utils/subscribe-status.ts */
enum class SubscribeAlertKind { Expired, Traffic }

fun isSubscribeExpired(sub: UserSubscribe?): Boolean {
    if (sub == null) return false
    if (sub.planId == null) return true
    val expiredAt = sub.expiredAt ?: return false
    return expiredAt * 1000L < System.currentTimeMillis()
}

fun getUsedTrafficBytes(sub: UserSubscribe?): Long {
    if (sub == null) return 0L
    return (sub.upload ?: 0L) + (sub.download ?: 0L)
}

fun isTrafficExhausted(sub: UserSubscribe?): Boolean {
    if (sub == null || isSubscribeExpired(sub)) return false
    val cap = sub.transferEnable ?: 0L
    if (cap <= 0L) return false
    return getUsedTrafficBytes(sub) >= cap
}

fun resolveSubscribeAlert(sub: UserSubscribe?): SubscribeAlertKind? {
    if (sub == null) return null
    if (isSubscribeExpired(sub)) return SubscribeAlertKind.Expired
    if (isTrafficExhausted(sub)) return SubscribeAlertKind.Traffic
    return null
}

fun subscribeAlertKey(sub: UserSubscribe, kind: SubscribeAlertKind): String = when (kind) {
    SubscribeAlertKind.Expired -> "expired:${sub.planId ?: 0}:${sub.expiredAt ?: 0}"
    SubscribeAlertKind.Traffic ->
        "traffic:${sub.planId ?: 0}:${sub.upload ?: 0}:${sub.download ?: 0}:${sub.transferEnable ?: 0}"
}
