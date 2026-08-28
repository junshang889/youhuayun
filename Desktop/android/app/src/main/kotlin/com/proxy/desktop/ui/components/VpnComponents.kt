package com.proxy.desktop.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.NotificationsNone
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.theme.VpnGreen
import com.proxy.desktop.ui.theme.themedBorder
import com.proxy.desktop.ui.theme.themedOnPrimary
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedPrimaryContainer
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

@Composable
fun VpnLogo(modifier: Modifier = Modifier) {
    val primary = themedPrimary()
    Box(
        modifier = modifier
            .size(88.dp)
            .shadow(12.dp, CircleShape, ambientColor = primary.copy(0.2f))
            .clip(CircleShape)
            .background(
                Brush.linearGradient(
                    listOf(primary.copy(alpha = 0.85f), primary)
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Icon(
                Icons.Default.Shield,
                contentDescription = null,
                tint = themedOnPrimary(),
                modifier = Modifier.size(34.dp)
            )
            Text("VPN", color = themedOnPrimary(), fontWeight = FontWeight.Bold, fontSize = 14.sp)
        }
    }
}

@Composable
fun PageHeader(
    title: String,
    showBell: Boolean = false,
    onBellClick: (() -> Unit)? = null,
    onRefresh: (() -> Unit)? = null
) {
    val primary = themedPrimary()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(title, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = themedTextPrimary())
        if (showBell && onBellClick != null) {
            Icon(
                Icons.Default.NotificationsNone,
                contentDescription = "公告",
                tint = primary,
                modifier = Modifier
                    .size(28.dp)
                    .clickable(onClick = onBellClick)
            )
        } else if (onRefresh != null) {
            Text(
                "刷新",
                color = primary,
                modifier = Modifier.clickable(onClick = onRefresh)
            )
        } else if (showBell) {
            Icon(Icons.Default.NotificationsNone, contentDescription = null, tint = primary)
        }
    }
}

@Composable
fun ServerSelectorPill(label: String, onClick: () -> Unit, delayLabel: String? = null) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(themedSurface())
            .border(1.dp, themedBorder(), RoundedCornerShape(999.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            Modifier
                .size(10.dp)
                .clip(CircleShape)
                .background(themedPrimary())
        )
        Spacer(Modifier.width(10.dp))
        Text(label, modifier = Modifier.weight(1f), color = themedTextPrimary(), fontWeight = FontWeight.Medium)
        if (!delayLabel.isNullOrBlank()) {
            Text(
                "${delayLabel}ms",
                color = themedTextSecondary(),
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.padding(end = 4.dp)
            )
        }
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = themedTextSecondary())
    }
}

@Composable
fun PowerConnectButton(running: Boolean, loading: Boolean, onClick: () -> Unit) {
    val primary = themedPrimary()
    Box(
        modifier = Modifier
            .size(180.dp)
            .shadow(if (running) 24.dp else 16.dp, CircleShape, ambientColor = primary.copy(0.25f))
            .clip(CircleShape)
            .background(themedSurface())
            .clickable(enabled = !loading, onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        if (loading) {
            CircularProgressIndicator(color = primary)
        } else {
            Box(
                modifier = Modifier
                    .size(120.dp)
                    .clip(CircleShape)
                    .background(if (running) primary else themedPrimaryContainer()),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    Icons.Default.PowerSettingsNew,
                    contentDescription = null,
                    tint = if (running) themedOnPrimary() else primary,
                    modifier = Modifier.size(52.dp)
                )
            }
        }
    }
}

@Composable
fun StatusCard(running: Boolean, message: String) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(Modifier.padding(18.dp)) {
            Text(
                if (running) "已连接" else "未连接",
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = themedTextPrimary()
            )
            Spacer(Modifier.height(4.dp))
            Text(
                if (running) message.ifBlank { "代理运行中" } else "点击按钮进行连接",
                color = themedTextSecondary(),
                fontSize = 14.sp
            )
        }
    }
}

@Composable
fun TrafficCard(upload: String, download: String) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Row(Modifier.padding(vertical = 18.dp)) {
            TrafficHalf(Icons.Default.ArrowUpward, upload, "上传", Modifier.weight(1f))
            Box(
                Modifier
                    .width(1.dp)
                    .height(48.dp)
                    .background(themedBorder())
            )
            TrafficHalf(Icons.Default.ArrowDownward, download, "下载", Modifier.weight(1f))
        }
    }
}

@Composable
private fun TrafficHalf(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    value: String,
    label: String,
    modifier: Modifier
) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, contentDescription = null, tint = themedPrimary(), modifier = Modifier.size(22.dp))
        Spacer(Modifier.height(6.dp))
        Text(value, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = themedTextPrimary())
        Text(label, color = themedTextSecondary(), fontSize = 13.sp)
    }
}

@Composable
fun ActiveTag(text: String = "激活") {
    Text(
        text,
        color = VpnGreen,
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(VpnGreen.copy(0.12f))
            .padding(horizontal = 10.dp, vertical = 4.dp)
    )
}
