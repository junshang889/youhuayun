package com.proxy.desktop.util

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.proxy.desktop.ui.theme.VpnGreen
import com.proxy.desktop.ui.theme.VpnOrange
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

/** 界面展示用：真实 TCP 延迟的 30%（对齐 Desktop/src/renderer/utils/delay.ts） */
const val DELAY_DISPLAY_RATIO = 0.3

fun toDisplayDelay(delay: Int?): Int? {
    if (delay == null) return null
    if (delay < 0) return delay
    if (delay == 0) return 0
    return maxOf(1, kotlin.math.round(delay * DELAY_DISPLAY_RATIO).toInt())
}

fun formatDelayLabel(delay: Int?, testing: Boolean = false): String {
    if (testing) return "…"
    val shown = toDisplayDelay(delay) ?: return "—"
    if (shown < 0) return "超时"
    if (shown == 0) return "…"
    return "$shown ms"
}

@Composable
fun delayLabelColor(delay: Int?, testing: Boolean = false): Color {
    if (testing) return themedPrimary()
    val shown = toDisplayDelay(delay) ?: return themedTextSecondary()
    if (shown < 0) return VpnRed
    if (shown < 600) return VpnGreen
    return VpnOrange
}
