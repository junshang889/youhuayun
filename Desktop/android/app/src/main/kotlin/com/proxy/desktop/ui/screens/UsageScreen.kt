package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.components.BentoCard
import com.proxy.desktop.ui.components.PageHeader
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedBorder
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.formatSpeedMbps
import com.proxy.desktop.util.formatTrafficGb
import androidx.compose.foundation.shape.RoundedCornerShape

/** 使用详情 — 对齐参考 UI 底部 Tab「使用详情」 */
@Composable
fun UsageScreen(state: AppUiState) {
    val sub = state.session.subscribe
    val usedBytes = (sub?.upload ?: 0L) + (sub?.download ?: 0L)
    val totalBytes = sub?.transferEnable ?: 0L
    val progress = if (totalBytes > 0) (usedBytes.toFloat() / totalBytes).coerceIn(0f, 1f) else 0f

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
            .verticalScroll(rememberScrollState())
    ) {
        PageHeader(title = "使用详情")
        BentoCard(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
        ) {
            Column(Modifier.padding(16.dp)) {
                Text("实时速率", fontSize = 13.sp, color = themedTextSecondary())
                Spacer(Modifier.height(8.dp))
                Text(
                    "↑ ${formatSpeedMbps(state.traffic.up)}    ↓ ${formatSpeedMbps(state.traffic.down)}",
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 16.sp,
                    color = themedTextPrimary()
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        BentoCard(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
        ) {
            Column(Modifier.padding(16.dp)) {
                Text("套餐流量", fontSize = 13.sp, color = themedTextSecondary())
                Spacer(Modifier.height(8.dp))
                Text(
                    "${formatTrafficGb(usedBytes)} / ${formatTrafficGb(totalBytes)} GB",
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = themedTextPrimary()
                )
                Spacer(Modifier.height(12.dp))
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = themedPrimary(),
                    trackColor = themedBorder()
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    "已用 ${(progress * 100).toInt()}%",
                    fontSize = 12.sp,
                    color = themedTextSecondary()
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        BentoCard(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
        ) {
            Column(Modifier.padding(16.dp)) {
                Text("连接状态", fontSize = 13.sp, color = themedTextSecondary())
                Spacer(Modifier.height(8.dp))
                Text(
                    if (state.vpnStatus.running) state.vpnStatus.message else "未连接",
                    fontWeight = FontWeight.Medium,
                    fontSize = 15.sp,
                    color = themedTextPrimary()
                )
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}
