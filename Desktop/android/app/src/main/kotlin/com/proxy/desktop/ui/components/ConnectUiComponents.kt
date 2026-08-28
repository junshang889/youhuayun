package com.proxy.desktop.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.NotificationsNone
import androidx.compose.material.icons.filled.PersonOutline
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.outlined.Dashboard
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.MainTab
import com.proxy.desktop.ui.theme.VpnGreen
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedBorder
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.regionFromNode

private val MapDotColor = Color(0xFFD0D7E2)
private val UploadBlue = Color(0xFF3D7EFF)
private val DownloadGreen = Color(0xFF52C41A)

@Composable
fun ConnectWorldMapBackground(
    selectedNode: String,
    modifier: Modifier = Modifier
) {
    val region = regionFromNode(selectedNode)
    val dots = listOf(
        18f to 38f, 22f to 44f, 32f to 62f, 48f to 36f, 52f to 38f, 62f to 48f,
        72f to 50f, 78f to 54f, 81f to 47f, 84f to 40f, 86f to 42f, 88f to 68f
    )
    Canvas(modifier = modifier.fillMaxWidth().fillMaxHeight()) {
        val sx = size.width / 100f
        val sy = size.height / 72f
        dots.forEach { (x, y) ->
            drawCircle(
                color = MapDotColor.copy(alpha = 0.55f),
                radius = 2.5f,
                center = Offset(x * sx, y * sy)
            )
        }
        if (selectedNode.isNotBlank()) {
            val tx = region.x * sx
            val ty = region.y * sy
            val ux = 50f * sx
            val uy = 58f * sy
            val path = Path().apply {
                moveTo(ux, uy)
                quadraticBezierTo((ux + tx) / 2f, minOf(ty, uy) - 18f, tx, ty)
            }
            drawPath(
                path = path,
                color = DownloadGreen.copy(alpha = 0.65f),
                style = Stroke(width = 2f, cap = StrokeCap.Round)
            )
            drawCircle(color = DownloadGreen.copy(alpha = 0.25f), radius = 10f, center = Offset(tx, ty))
            drawCircle(color = DownloadGreen, radius = 5f, center = Offset(tx, ty))
            drawCircle(color = UploadBlue.copy(alpha = 0.2f), radius = 12f, center = Offset(ux, uy))
            drawCircle(color = UploadBlue, radius = 5f, center = Offset(ux, uy))
        }
    }
}

@Composable
fun ConnectTopActions(
    showBell: Boolean,
    onLanguage: () -> Unit,
    onNotice: (() -> Unit)?,
    onProfile: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.End,
        verticalAlignment = Alignment.CenterVertically
    ) {
        TopActionIcon(Icons.Default.Language, "语言", onLanguage)
        Spacer(Modifier.width(8.dp))
        Box {
            TopActionIcon(Icons.Default.NotificationsNone, "公告", onNotice ?: {})
            if (showBell) {
                Box(
                    Modifier
                        .align(Alignment.TopEnd)
                        .size(8.dp)
                        .clip(CircleShape)
                        .background(VpnRed)
                )
            }
        }
        Spacer(Modifier.width(8.dp))
        TopActionIcon(Icons.Default.PersonOutline, "个人中心", onProfile)
    }
}

@Composable
private fun TopActionIcon(icon: ImageVector, desc: String, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(40.dp)
            .clip(CircleShape)
            .background(themedSurface())
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = desc, tint = themedTextSecondary(), modifier = Modifier.size(20.dp))
    }
}

@Composable
fun ConnectionStatusBanner(running: Boolean, directMode: Boolean) {
    val bg = when {
        directMode -> Color(0xFFEFF3F8)
        running -> Color(0xFFE8F8EF)
        else -> Color(0xFFF5F6F8)
    }
    val accent = when {
        directMode -> themedPrimary()
        running -> VpnGreen
        else -> themedTextSecondary()
    }
    val label = when {
        directMode -> "直连模式"
        running -> "已连接"
        else -> "未连接"
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(bg)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            when {
                directMode -> Icons.Default.Speed
                running -> Icons.Default.CheckCircle
                else -> Icons.Default.PowerSettingsNew
            },
            contentDescription = null,
            tint = accent,
            modifier = Modifier.size(20.dp)
        )
        Text(
            label,
            modifier = Modifier.padding(start = 10.dp),
            fontWeight = FontWeight.SemiBold,
            fontSize = 15.sp,
            color = themedTextPrimary()
        )
    }
}

@Composable
fun ReferenceProxyModeRow(proxyMode: String, onModeChange: (String) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(999.dp))
            .background(Color(0xFFF0F2F6))
            .padding(4.dp)
    ) {
        ReferenceModeChip("规则", proxyMode == "rule", Modifier.weight(1f)) { onModeChange("rule") }
        ReferenceModeChip("全局", proxyMode == "global", Modifier.weight(1f)) { onModeChange("global") }
        ReferenceModeChip("直连", proxyMode == "direct", Modifier.weight(1f)) { onModeChange("direct") }
    }
}

@Composable
private fun ReferenceModeChip(label: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) Color.White else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            label,
            fontSize = 14.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            color = if (selected) themedTextPrimary() else themedTextSecondary()
        )
    }
}

@Composable
fun SpeedStatCard(
    label: String,
    value: String,
    accent: Color,
    samples: List<Float>,
    modifier: Modifier = Modifier,
    showChart: Boolean = true
) {
    Card(
        modifier = modifier,
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = Color(0xFFF8FAFD)),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp)
    ) {
        Column(Modifier.padding(horizontal = 10.dp, vertical = 8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier
                        .size(22.dp)
                        .clip(RoundedCornerShape(7.dp))
                        .background(accent.copy(alpha = 0.12f)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(if (label == "上传") "↑" else "↓", color = accent, fontWeight = FontWeight.Bold, fontSize = 11.sp)
                }
                Spacer(Modifier.width(6.dp))
                Text(label, fontSize = 11.sp, color = themedTextSecondary())
            }
            Spacer(Modifier.height(4.dp))
            Text(value, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = themedTextPrimary())
            if (showChart && samples.isNotEmpty()) {
                Spacer(Modifier.height(4.dp))
                MiniSparkline(samples, accent, Modifier.fillMaxWidth().height(18.dp))
            }
        }
    }
}

@Composable
private fun MiniSparkline(samples: List<Float>, color: Color, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        if (samples.isEmpty()) return@Canvas
        val step = size.width / (samples.size - 1).coerceAtLeast(1)
        val path = Path()
        samples.forEachIndexed { index, value ->
            val x = index * step
            val y = size.height - (value.coerceIn(0f, 1f) * size.height * 0.85f) - 2f
            if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path = path, color = color, style = Stroke(width = 2.5f, cap = StrokeCap.Round))
    }
}

@Composable
fun ReferenceNodeRow(flag: String, nodeLabel: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFFF8FAFD))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(flag, fontSize = 22.sp)
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text("选择节点", fontSize = 12.sp, color = themedTextSecondary())
            Text(nodeLabel, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = themedTextPrimary())
        }
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = themedTextSecondary())
    }
}

@Composable
fun ReferenceConnectButton(
    running: Boolean,
    loading: Boolean,
    directMode: Boolean,
    canConnect: Boolean,
    onClick: () -> Unit,
    onDisabledClick: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val bg = when {
        loading -> themedPrimary().copy(alpha = 0.7f)
        directMode -> Color(0xFF8A94A8)
        running -> VpnGreen
        else -> VpnRed
    }
    val label = when {
        loading -> "处理中…"
        directMode -> "直连模式"
        running -> "已连接"
        else -> "未连接"
    }
    val subtitle = when {
        loading -> null
        directMode -> "请切换到「规则」或「全局」后连接"
        running -> "点击断开"
        canConnect -> "点击连接"
        else -> "请先选择节点"
    }
    val clickable = !loading && (canConnect || running || directMode || onDisabledClick != null)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(56.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(bg.copy(alpha = if (clickable && !directMode) 1f else 0.85f))
            .clickable(enabled = clickable) {
                when {
                    loading -> Unit
                    directMode -> onDisabledClick?.invoke()
                    running || canConnect -> onClick()
                    else -> onDisabledClick?.invoke()
                }
            },
        contentAlignment = Alignment.Center
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (loading) {
                CircularProgressIndicator(color = Color.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                Spacer(Modifier.width(8.dp))
            } else {
                Icon(
                    if (running) Icons.Default.CheckCircle else Icons.Default.PowerSettingsNew,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(Modifier.width(8.dp))
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(label, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                if (subtitle != null) {
                    Text(
                        subtitle,
                        color = Color.White.copy(alpha = 0.88f),
                        fontSize = 11.sp
                    )
                }
            }
        }
    }
}

@Composable
fun ReferenceMainCard(
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Box(Modifier.fillMaxSize().padding(12.dp)) {
            content()
        }
    }
}

@Composable
fun ReferenceBottomNav(current: MainTab, onTab: (MainTab) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(themedSurface())
            .navigationBarsPadding()
            .padding(horizontal = 6.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceAround
    ) {
        ReferenceNavItem("连接", Icons.Default.PowerSettingsNew, current == MainTab.Connect) { onTab(MainTab.Connect) }
        ReferenceNavItem("选购套餐", Icons.Default.Storefront, current == MainTab.Shop) { onTab(MainTab.Shop) }
        ReferenceNavItem("使用详情", Icons.Outlined.Dashboard, current == MainTab.Usage) { onTab(MainTab.Usage) }
        ReferenceNavItem("工单", Icons.Default.SupportAgent, current == MainTab.Ticket) { onTab(MainTab.Ticket) }
        ReferenceNavItem("个人中心", Icons.Default.PersonOutline, current == MainTab.Profile) { onTab(MainTab.Profile) }
    }
}

@Composable
private fun ReferenceNavItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp, vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Icon(
            icon,
            contentDescription = label,
            tint = if (selected) themedPrimary() else themedTextSecondary(),
            modifier = Modifier.size(22.dp)
        )
        Text(
            label,
            fontSize = 10.sp,
            maxLines = 1,
            color = if (selected) themedPrimary() else themedTextSecondary(),
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            modifier = Modifier.padding(top = 2.dp)
        )
    }
}

@Composable
fun ConnectScreenBackground(modifier: Modifier = Modifier) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFFF5F7FB), themedBg(), themedBg())
                )
            )
    )
}
