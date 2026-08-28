package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.components.AccountStatsRow
import com.proxy.desktop.ui.components.BentoCard
import com.proxy.desktop.ui.components.PageHeader
import com.proxy.desktop.ui.components.QuickActionGrid
import com.proxy.desktop.ui.components.TrafficQuotaBentoCell
import com.proxy.desktop.ui.localization.appStr
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.formatExpireDateShort
import com.proxy.desktop.util.formatMoneyYuan
import com.proxy.desktop.util.formatTrafficGb
import androidx.compose.foundation.layout.Row

@Composable
fun ProfileScreen(
    state: AppUiState,
    appVersion: String,
    onRefresh: () -> Unit,
    onLogout: () -> Unit,
    onOpenShop: () -> Unit,
    onOpenOrders: () -> Unit,
    onInvite: () -> Unit,
    onBuyTraffic: () -> Unit,
    onOpenSupport: () -> Unit,
    onOpenPreferences: () -> Unit,
    onOpenLogs: () -> Unit
) {
    val sub = state.session.subscribe
    val usedBytes = (sub?.upload ?: 0L) + (sub?.download ?: 0L)
    val totalBytes = sub?.transferEnable ?: 0L
    val trafficProgress = if (totalBytes > 0) {
        (usedBytes.toFloat() / totalBytes).coerceIn(0f, 1f)
    } else {
        0f
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
            .verticalScroll(rememberScrollState())
    ) {
        PageHeader(
            title = "个人中心",
            onRefresh = if (state.accountRefreshing) null else onRefresh
        )
        if (state.accountRefreshing) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = themedPrimary(), modifier = Modifier.padding(8.dp))
            }
        }

        Text(
            "Hi, ${state.session.email ?: "用户"} 👋",
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp),
            fontSize = 18.sp,
            fontWeight = FontWeight.Medium,
            color = themedTextPrimary()
        )
        Spacer(Modifier.height(8.dp))

        AccountStatsRow(
            balance = formatMoneyYuan(state.userBalance),
            planName = sub?.planName ?: "—",
            expired = formatExpireDateShort(sub?.expiredAt)
        )
        Spacer(Modifier.height(12.dp))

        TrafficQuotaBentoCell(
            usedLabel = formatTrafficGb(usedBytes),
            totalLabel = formatTrafficGb(totalBytes),
            progress = trafficProgress,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
        )
        Spacer(Modifier.height(16.dp))

        QuickActionGrid(
            supportEnabled = state.hasOnlineSupport,
            onBuyPlan = onOpenShop,
            onBuyTraffic = onBuyTraffic,
            onInvite = onInvite,
            onSupport = onOpenSupport
        )
        Spacer(Modifier.height(8.dp))

        Text(
            "更多",
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp),
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            color = themedTextSecondary()
        )

        ProfileMenuRow(Icons.Default.ShoppingBag, "在线商店", onOpenShop)
        ProfileMenuRow(Icons.AutoMirrored.Filled.ReceiptLong, "我的订单", onOpenOrders)
        ProfileMenuRow(Icons.Default.CardGiftcard, "邀请好友", onInvite)
        ProfileMenuRow(Icons.Default.Refresh, "刷新订阅与节点", onRefresh)
        ProfileMenuRow(Icons.Default.Settings, appStr("preferences"), onOpenPreferences)
        ProfileMenuRow(Icons.Default.BugReport, appStr("runtimeLogs"), onOpenLogs)

        BentoCard(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp)
        ) {
            Column(Modifier.padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Default.Info, contentDescription = null, tint = themedPrimary())
                    Text(
                        appStr("about"),
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp,
                        color = themedTextPrimary(),
                        modifier = Modifier.padding(start = 8.dp)
                    )
                }
                Spacer(Modifier.height(10.dp))
                Text(state.session.brandName ?: "VPN", fontWeight = FontWeight.Medium, color = themedTextPrimary())
                Text(
                    "${appStr("version")} $appVersion · ${appStr("nodes")}: ${state.nodes.size}",
                    color = themedTextSecondary(),
                    fontSize = 13.sp,
                    modifier = Modifier.padding(top = 4.dp)
                )
                Text(
                    "VPN: ${if (state.vpnStatus.running) "已连接" else "未连接"}",
                    color = themedTextSecondary(),
                    fontSize = 13.sp,
                    modifier = Modifier.padding(top = 4.dp)
                )
            }
        }

        Spacer(Modifier.height(16.dp))
        Button(
            onClick = onLogout,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .height(52.dp),
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = VpnRed)
        ) {
            Text("登出", fontSize = 16.sp, fontWeight = FontWeight.Medium)
        }
        Spacer(Modifier.height(88.dp))
    }
}

@Composable
private fun ProfileMenuRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    onClick: () -> Unit
) {
    BentoCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 4.dp),
        onClick = onClick
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = null, tint = themedPrimary())
            Text(
                title,
                modifier = Modifier.padding(start = 14.dp),
                fontWeight = FontWeight.Medium,
                fontSize = 15.sp,
                color = themedTextPrimary()
            )
        }
    }
}
