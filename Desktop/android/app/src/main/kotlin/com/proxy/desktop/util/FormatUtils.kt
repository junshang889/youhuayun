package com.proxy.desktop.util

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

fun formatBytes(bytes: Long): String {
    if (bytes <= 0) return "0.0B"
    val units = arrayOf("B", "KB", "MB", "GB", "TB")
    var value = bytes.toDouble()
    var idx = 0
    while (value >= 1024 && idx < units.lastIndex) {
        value /= 1024
        idx++
    }
    return if (idx == 0) "${bytes}B" else String.format(Locale.US, "%.1f%s", value, units[idx])
}

/** 实时速率展示（Mbps），对齐参考 UI */
fun formatSpeedMbps(bytesPerSec: Long): String {
    if (bytesPerSec <= 0) return "0 Mbps"
    val mbps = bytesPerSec * 8.0 / (1024 * 1024)
    return String.format(Locale.US, "%.1f Mbps", mbps)
}

/** 对齐 Desktop/src/renderer/utils/format.ts formatSpeedCompact */
fun formatSpeedCompact(bytes: Long): String {
    if (bytes <= 0) return "0B"
    val b = bytes.toDouble()
    return when {
        b < 1024 -> String.format(Locale.US, "%.0fB", b)
        b < 1024 * 1024 -> String.format(Locale.US, "%.1fK", b / 1024)
        b < 1024 * 1024 * 1024 -> String.format(Locale.US, "%.1fM", b / (1024 * 1024))
        else -> String.format(Locale.US, "%.1fG", b / (1024 * 1024 * 1024))
    }
}

fun formatExpireTime(seconds: Long?): String {
    if (seconds == null || seconds <= 0) return "—"
    return SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.getDefault()).format(Date(seconds * 1000))
}

fun formatExpireDateShort(seconds: Long?): String {
    if (seconds == null || seconds <= 0) return "—"
    return SimpleDateFormat("yyyy/MM/dd", Locale.getDefault()).format(Date(seconds * 1000))
}

fun formatMoneyYuan(cents: Long?): String {
    if (cents == null) return "0.00"
    return String.format(Locale.US, "%.2f", cents / 100.0)
}

fun formatTrafficGb(bytes: Long): String {
    if (bytes <= 0) return "0.00"
    return String.format(Locale.US, "%.2f", bytes.toDouble() / (1024 * 1024 * 1024))
}

fun daysUntil(seconds: Long?): Long? {
    if (seconds == null || seconds <= 0) return null
    val diff = seconds * 1000 - System.currentTimeMillis()
    return TimeUnit.MILLISECONDS.toDays(diff).coerceAtLeast(0)
}
