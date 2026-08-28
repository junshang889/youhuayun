package com.proxy.desktop.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Bolt
import androidx.compose.material.icons.filled.HelpOutline
import androidx.compose.material.icons.filled.NotificationsNone
import androidx.compose.material.icons.filled.PowerSettingsNew
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.data.models.ProxyNode
import com.proxy.desktop.util.delayLabelColor
import com.proxy.desktop.util.formatDelayLabel
import com.proxy.desktop.ui.theme.VpnGreen
import com.proxy.desktop.ui.theme.VpnOrange
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedBorder
import com.proxy.desktop.ui.theme.themedOnPrimary
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedPrimaryContainer
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedSurfaceVariant
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

@Composable
fun BentoCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable () -> Unit
) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && onClick != null) 0.98f else 1f,
        animationSpec = tween(180),
        label = "bentoScale"
    )
    Card(
        modifier = modifier
            .scale(scale)
            .then(
                if (onClick != null) {
                    Modifier.clickable(interactionSource = interaction, indication = null, onClick = onClick)
                } else {
                    Modifier
                }
            ),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp)
    ) {
        content()
    }
}

@Composable
fun AccelerateTopBar(
    title: String,
    upload: String,
    download: String,
    showBell: Boolean,
    onBellClick: (() -> Unit)?
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(title, fontSize = 24.sp, fontWeight = FontWeight.Bold, color = themedTextPrimary())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
            SpeedPill("↑ $upload")
            SpeedPill("↓ $download")
            if (showBell && onBellClick != null) {
                Icon(
                    Icons.Default.NotificationsNone,
                    contentDescription = "公告",
                    tint = themedPrimary(),
                    modifier = Modifier
                        .size(26.dp)
                        .clickable(onClick = onBellClick)
                )
            }
        }
    }
}

@Composable
private fun SpeedPill(text: String) {
    Text(
        text,
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(themedSurfaceVariant())
            .padding(horizontal = 10.dp, vertical = 5.dp),
        fontSize = 12.sp,
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Medium,
        color = themedTextPrimary()
    )
}

@Composable
fun ProxyModeSwitchRow(
    proxyMode: String,
    onModeChange: (String) -> Unit
) {
    var helpOpen by remember { mutableStateOf(false) }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier
                .weight(1f)
                .clip(RoundedCornerShape(999.dp))
                .background(themedSurfaceVariant())
                .padding(4.dp)
        ) {
            ModeChip(
                label = "智能代理",
                selected = proxyMode != "global",
                modifier = Modifier.weight(1f),
                onClick = { onModeChange("rule") }
            )
            ModeChip(
                label = "全局代理",
                selected = proxyMode == "global",
                modifier = Modifier.weight(1f),
                onClick = { onModeChange("global") }
            )
        }
        Icon(
            Icons.Default.HelpOutline,
            contentDescription = "说明",
            tint = themedTextSecondary(),
            modifier = Modifier
                .size(28.dp)
                .clickable { helpOpen = true }
                .padding(4.dp)
        )
    }
    if (helpOpen) {
        AlertDialog(
            onDismissRequest = { helpOpen = false },
            title = { Text("代理模式说明") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("智能代理：按分流规则处理，国内与局域网通常直连，其余走所选节点。日常使用推荐。", fontSize = 14.sp)
                    Text("全局代理：所有流量走 GLOBAL 组所选节点，适合需要全部流量经代理的场景。", fontSize = 14.sp)
                    Text("切换模式后，若已连接建议重新连接。", fontSize = 13.sp, color = themedTextSecondary())
                }
            },
            confirmButton = {
                TextButton(onClick = { helpOpen = false }) { Text("我知道了", color = themedPrimary()) }
            }
        )
    }
}

@Composable
private fun ModeChip(label: String, selected: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val primary = themedPrimary()
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) primary else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            label,
            fontSize = 14.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            color = if (selected) themedOnPrimary() else themedTextSecondary()
        )
    }
}

@Composable
fun AndroidVpnModeRow(running: Boolean) {
    BentoCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp)
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("VPN 隧道", fontWeight = FontWeight.SemiBold, fontSize = 15.sp, color = themedTextPrimary())
                    Spacer(Modifier.width(8.dp))
                    Text(
                        "系统级",
                        fontSize = 11.sp,
                        color = VpnOrange,
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .background(VpnOrange.copy(0.12f))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    if (running) "系统 VPN 已建立，流量经 Core 转发" else "Android 使用 VpnService 接管流量",
                    fontSize = 13.sp,
                    color = themedTextSecondary()
                )
            }
            Icon(
                Icons.Default.Shield,
                contentDescription = null,
                tint = if (running) VpnGreen else themedTextSecondary(),
                modifier = Modifier.size(28.dp)
            )
        }
    }
}

@Composable
fun LatencyBentoCell(delayMs: Int?, testing: Boolean, modifier: Modifier = Modifier) {
    BentoCard(modifier = modifier) {
        Column(Modifier.padding(16.dp)) {
            Text("当前延迟", fontSize = 13.sp, color = themedTextSecondary())
            Spacer(Modifier.height(8.dp))
            Text(
                formatDelayLabel(delayMs, testing),
                fontSize = 28.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                color = delayLabelColor(delayMs, testing)
            )
            Text(
                if (testing) "测速中…" else "所选节点",
                fontSize = 12.sp,
                color = themedTextSecondary(),
                modifier = Modifier.padding(top = 4.dp)
            )
        }
    }
}

@Composable
fun TrafficQuotaBentoCell(
    usedLabel: String,
    totalLabel: String,
    progress: Float,
    modifier: Modifier = Modifier
) {
    BentoCard(modifier = modifier) {
        Column(Modifier.padding(16.dp)) {
            Text("剩余流量", fontSize = 13.sp, color = themedTextSecondary())
            Spacer(Modifier.height(6.dp))
            Text(
                "$usedLabel / $totalLabel GB",
                fontSize = 15.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = FontFamily.Monospace,
                color = themedTextPrimary()
            )
            Spacer(Modifier.height(10.dp))
            LinearProgressIndicator(
                progress = { (1f - progress).coerceIn(0f, 1f) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(999.dp)),
                color = themedPrimary(),
                trackColor = themedBorder()
            )
        }
    }
}

@Composable
fun CompactConnectSummary(
    running: Boolean,
    statusMessage: String,
    delayMs: Int?,
    delayTesting: Boolean,
    usedGb: String,
    totalGb: String,
    trafficProgress: Float,
    modifier: Modifier = Modifier
) {
    BentoCard(modifier = modifier) {
        Column(Modifier.padding(horizontal = 16.dp, vertical = 14.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    if (running) "已连接" else "未连接",
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp,
                    color = if (running) VpnGreen else themedTextPrimary()
                )
                Text(
                    formatDelayLabel(delayMs, delayTesting),
                    fontSize = 13.sp,
                    fontFamily = FontFamily.Monospace,
                    color = delayLabelColor(delayMs, delayTesting)
                )
            }
            Spacer(Modifier.height(4.dp))
            Text(
                statusMessage.ifBlank { if (running) "代理运行中" else "选择节点后点击连接" },
                fontSize = 13.sp,
                color = themedTextSecondary(),
                maxLines = 1
            )
            if (totalGb != "0.00") {
                Spacer(Modifier.height(10.dp))
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("剩余流量", fontSize = 12.sp, color = themedTextSecondary())
                    Text(
                        "$usedGb / $totalGb GB",
                        fontSize = 12.sp,
                        fontFamily = FontFamily.Monospace,
                        color = themedTextSecondary()
                    )
                }
                Spacer(Modifier.height(6.dp))
                LinearProgressIndicator(
                    progress = { (1f - trafficProgress).coerceIn(0f, 1f) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(4.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = themedPrimary(),
                    trackColor = themedBorder()
                )
            }
        }
    }
}

@Composable
fun ConnectHeroCell(
    running: Boolean,
    loading: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val primary = themedPrimary()
    BentoCard(
        modifier = modifier,
        onClick = if (!loading) onClick else null
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            primary.copy(alpha = if (running) 0.18f else 0.08f),
                            themedSurface()
                        )
                    )
                )
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                if (loading) {
                    CircularProgressIndicator(color = primary, modifier = Modifier.size(72.dp))
                    Spacer(Modifier.height(12.dp))
                    Text("处理中…", color = themedTextSecondary(), fontSize = 15.sp)
                } else {
                    Box(
                        Modifier
                            .size(96.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (running) primary else themedPrimaryContainer()),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            Icons.Default.PowerSettingsNew,
                            contentDescription = null,
                            tint = if (running) themedOnPrimary() else primary,
                            modifier = Modifier.size(48.dp)
                        )
                    }
                    Spacer(Modifier.height(14.dp))
                    Text(
                        if (running) "已连接" else "点击连接",
                        fontWeight = FontWeight.Bold,
                        fontSize = 20.sp,
                        color = themedTextPrimary()
                    )
                    Text(
                        if (running) "代理运行中" else "选择节点后一键加速",
                        fontSize = 14.sp,
                        color = themedTextSecondary(),
                        modifier = Modifier.padding(top = 4.dp)
                    )
                }
            }
        }
    }
}

@Composable
fun NodeSelectorRow(
    label: String,
    delayLabel: String?,
    onClick: () -> Unit,
    onDelayTest: () -> Unit,
    delayTesting: Boolean
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier
                .weight(1f)
                .clip(RoundedCornerShape(16.dp))
                .background(themedSurface())
                .border(1.dp, themedBorder(), RoundedCornerShape(16.dp))
                .clickable(onClick = onClick)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                Modifier
                    .size(10.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(themedPrimary())
            )
            Spacer(Modifier.width(10.dp))
            Text(label, Modifier.weight(1f), fontWeight = FontWeight.Medium, color = themedTextPrimary())
            if (!delayLabel.isNullOrBlank()) {
                Text("${delayLabel}ms", fontSize = 13.sp, color = themedTextSecondary())
            }
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = themedTextSecondary())
        }
        Box(
            Modifier
                .size(52.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(themedPrimary())
                .clickable(enabled = !delayTesting, onClick = onDelayTest),
            contentAlignment = Alignment.Center
        ) {
            if (delayTesting) {
                CircularProgressIndicator(
                    color = themedOnPrimary(),
                    modifier = Modifier.size(24.dp),
                    strokeWidth = 2.dp
                )
            } else {
                Icon(Icons.Default.Bolt, null, tint = themedOnPrimary())
            }
        }
    }
}

@Composable
fun QuickActionGrid(
    supportEnabled: Boolean,
    onBuyPlan: () -> Unit,
    onBuyTraffic: () -> Unit,
    onInvite: () -> Unit,
    onSupport: () -> Unit
) {
    Column(
        modifier = Modifier.padding(horizontal = 20.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            QuickActionButton(
                label = "购买套餐",
                color = Color(0xFF3D7EFF),
                modifier = Modifier.weight(1f),
                onClick = onBuyPlan
            )
            QuickActionButton(
                label = "购买流量",
                color = Color(0xFF52C41A),
                modifier = Modifier.weight(1f),
                onClick = onBuyTraffic
            )
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            QuickActionButton(
                label = "邀请好友",
                color = Color(0xFFFF6B9D),
                modifier = Modifier.weight(1f),
                onClick = onInvite
            )
            if (supportEnabled) {
                QuickActionButton(
                    label = "在线客服",
                    color = Color(0xFF9254DE),
                    modifier = Modifier.weight(1f),
                    onClick = onSupport
                )
            }
        }
    }
}

@Composable
fun QuickActionButton(label: String, color: Color, modifier: Modifier, onClick: () -> Unit) {
    BentoCard(modifier = modifier, onClick = onClick) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(label, fontWeight = FontWeight.Medium, fontSize = 14.sp, color = themedTextPrimary())
            Text("↗", color = color, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun AccountStatsRow(
    balance: String,
    planName: String,
    expired: String
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        AccountStatCell("账户余额", balance, "💰", Modifier.weight(1f))
        AccountStatCell("会员等级", planName, "👑", Modifier.weight(1f))
    }
    Spacer(Modifier.height(10.dp))
    BentoCard(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp)
    ) {
        Row(
            Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("📅", fontSize = 20.sp)
            Column(Modifier.padding(start = 12.dp)) {
                Text("等级过期", fontSize = 12.sp, color = themedTextSecondary())
                Text(expired, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, color = themedTextPrimary())
            }
        }
    }
}

@Composable
private fun AccountStatCell(title: String, value: String, emoji: String, modifier: Modifier) {
    BentoCard(modifier = modifier) {
        Column(Modifier.padding(14.dp)) {
            Text(emoji, fontSize = 18.sp)
            Spacer(Modifier.height(6.dp))
            Text(title, fontSize = 12.sp, color = themedTextSecondary())
            Text(
                value,
                fontWeight = FontWeight.SemiBold,
                fontSize = 14.sp,
                color = themedTextPrimary(),
                maxLines = 1
            )
        }
    }
}

@Composable
fun NodeListBentoCell(
    nodes: List<ProxyNode>,
    selectedNode: String,
    testingNodes: Set<String>,
    onSelectNode: (String) -> Unit,
    onViewAll: () -> Unit,
    modifier: Modifier = Modifier
) {
    BentoCard(modifier = modifier) {
        Column(Modifier.padding(16.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("节点列表", fontWeight = FontWeight.Bold, fontSize = 16.sp, color = themedTextPrimary())
                Text(
                    "全部",
                    color = themedPrimary(),
                    fontSize = 14.sp,
                    modifier = Modifier.clickable(onClick = onViewAll)
                )
            }
            Spacer(Modifier.height(8.dp))
            if (nodes.isEmpty()) {
                Text("暂无节点，请在个人中心刷新订阅", color = themedTextSecondary(), fontSize = 14.sp)
            } else {
                nodes.take(6).forEach { node ->
                    val selected = node.name == selectedNode ||
                        (selectedNode.isBlank() && node == nodes.firstOrNull())
                    val testing = node.name in testingNodes
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (selected) themedPrimaryContainer() else Color.Transparent)
                            .clickable { onSelectNode(node.name) }
                            .padding(horizontal = 8.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            if (selected) "✓ ${node.name}" else node.name,
                            Modifier.weight(1f),
                            color = if (selected) themedPrimary() else themedTextPrimary(),
                            fontSize = 15.sp,
                            fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal
                        )
                        Text(
                            formatDelayLabel(node.delay, testing),
                            fontSize = 13.sp,
                            color = delayLabelColor(node.delay, testing)
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun SwitchHintBanner(
    hint: String,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(themedPrimaryContainer())
            .clickable(onClick = onDismiss)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(hint, Modifier.weight(1f), fontSize = 13.sp, color = themedTextPrimary())
        Text("×", color = themedTextSecondary(), fontSize = 18.sp)
    }
}
