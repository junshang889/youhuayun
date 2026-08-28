package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.components.ActiveTag
import com.proxy.desktop.ui.components.PageHeader
import com.proxy.desktop.ui.theme.VpnOrange
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedBorder
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedPrimaryContainer
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.daysUntil
import com.proxy.desktop.util.formatBytes
import com.proxy.desktop.util.formatExpireTime

@Composable
fun AccountScreen(
    state: AppUiState,
    onRefresh: () -> Unit,
    onLogout: () -> Unit,
    onOpenShop: () -> Unit,
    onOpenOrders: () -> Unit,
    onInvite: () -> Unit
) {
    val sub = state.session.subscribe
    val used = (sub?.upload ?: 0L) + (sub?.download ?: 0L)
    val total = sub?.transferEnable ?: 0L
    val progress = if (total > 0) (used.toFloat() / total).coerceIn(0f, 1f) else 0f
    val daysLeft = daysUntil(sub?.expiredAt)

    val primary = themedPrimary()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
            .verticalScroll(rememberScrollState())
    ) {
        PageHeader(title = "账号", onRefresh = if (state.accountRefreshing) null else onRefresh)
        if (state.accountRefreshing) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = primary, modifier = Modifier.size(24.dp))
            }
        }
        Text(
            text = "Hi, ${state.session.email ?: "用户"} 👋",
            modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp),
            fontSize = 18.sp,
            fontWeight = FontWeight.Medium,
            color = themedTextPrimary()
        )
        Spacer(Modifier.height(8.dp))
        VipCard(
            primary = primary,
            planName = sub?.planName ?: "VIP",
            expiredAt = formatExpireTime(sub?.expiredAt),
            usedText = formatBytes(used),
            totalText = formatBytes(total),
            progress = progress,
            resetHint = daysLeft?.let { "套餐将在 ${it} 天后到期" }
                ?: sub?.expiredAt?.let { "流量将在到期后重置" }
        )
        Spacer(Modifier.height(16.dp))
        MenuRow(Icons.Default.ShoppingBag, "在线商店", primary, onClick = onOpenShop)
        MenuRow(Icons.Default.ReceiptLong, "我的订单", VpnOrange, onClick = onOpenOrders)
        MenuRow(Icons.Default.CardGiftcard, "邀请好友", Color(0xFF52C41A), onClick = onInvite)
        Spacer(Modifier.height(24.dp))
        Button(
            onClick = onLogout,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .height(52.dp),
            shape = RoundedCornerShape(12.dp),
            colors = ButtonDefaults.buttonColors(containerColor = VpnRed)
        ) {
            Text("登出", fontSize = 16.sp, fontWeight = FontWeight.Medium)
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun VipCard(
    primary: Color,
    planName: String,
    expiredAt: String,
    usedText: String,
    totalText: String,
    progress: Float,
    resetHint: String?
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(Modifier.padding(18.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(themedPrimaryContainer()),
                    contentAlignment = Alignment.Center
                ) {
                    Text("VIP", color = primary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                }
                ActiveTag()
            }
            Spacer(Modifier.height(12.dp))
            Text(planName, fontWeight = FontWeight.Bold, fontSize = 20.sp, color = themedTextPrimary())
            Text(expiredAt, color = themedTextSecondary(), fontSize = 13.sp)
            Spacer(Modifier.height(16.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("套餐包流量", color = themedTextPrimary(), fontSize = 14.sp)
                Text("已用 $usedText / 总计$totalText", color = themedTextSecondary(), fontSize = 13.sp)
            }
            Spacer(Modifier.height(8.dp))
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(8.dp)
                    .clip(RoundedCornerShape(999.dp)),
                color = primary,
                trackColor = themedBorder()
            )
            resetHint?.let {
                Spacer(Modifier.height(8.dp))
                Text(it, color = VpnOrange, fontSize = 13.sp)
            }
        }
    }
}

@Composable
private fun MenuRow(icon: ImageVector, title: String, tint: Color, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 6.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(themedSurface())
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(24.dp))
        Text(
            title,
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 12.dp),
            color = themedTextPrimary(),
            fontSize = 16.sp
        )
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = themedTextSecondary())
    }
}
