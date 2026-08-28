package com.proxy.desktop.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.data.models.InviteCode
import com.proxy.desktop.data.models.InviteData
import com.proxy.desktop.data.models.UserCommConfig
import com.proxy.desktop.ui.theme.VpnGreen
import com.proxy.desktop.ui.theme.VpnRed
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedPrimaryContainer
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedSurfaceVariant
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.buildInviteUrl
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class InviteUiState(
    val loading: Boolean = false,
    val error: String? = null,
    val data: InviteData? = null,
    val commConfig: UserCommConfig? = null,
    val balance: Long? = null,
    val actionLoading: Boolean = false
)

@Composable
fun InviteScreen(
    visible: Boolean,
    state: InviteUiState,
    inviteLinkBase: String,
    onBack: () -> Unit,
    onReload: () -> Unit,
    onGenerate: () -> Unit,
    onCopied: (String) -> Unit
) {
    if (!visible) return
    val context = LocalContext.current
    val currency = state.commConfig?.currencySymbol ?: "¥"

    val primary = themedPrimary()

    Column(
        Modifier
            .fillMaxSize()
            .background(themedBg())
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "返回", tint = primary)
            }
            Column(Modifier.weight(1f)) {
                Text("邀请好友", fontWeight = FontWeight.Bold, fontSize = 18.sp, color = themedTextPrimary())
                Text("邀请好友注册，获得佣金返利", fontSize = 13.sp, color = themedTextSecondary())
            }
            OutlinedButton(onClick = onReload, enabled = !state.loading) {
                Text("刷新", fontSize = 13.sp)
            }
        }

        if (state.loading && state.data == null) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = primary)
            }
            return
        }

        state.error?.let {
            Text(it, color = VpnRed, modifier = Modifier.padding(horizontal = 20.dp, vertical = 8.dp))
        }

        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            state.data?.let { data ->
                InviteSection("邀请统计") {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        StatCard("邀请人数", data.totalInvites.toString(), Modifier.weight(1f))
                        StatCard("返利比例", "${data.commissionRate}%", Modifier.weight(1f))
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        StatCard("累计返利", formatMoney(data.totalEarned, currency), Modifier.weight(1f))
                        StatCard("确认中", formatMoney(data.confirmingCommission, currency), Modifier.weight(1f))
                    }
                }

                InviteSection("账户信息") {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        StatCard(
                            "账户余额",
                            state.balance?.let { formatMoney(it / 100.0, currency) } ?: "—",
                            Modifier.weight(1f)
                        )
                        StatCard(
                            "佣金余额",
                            formatMoney(data.availableCommission, currency),
                            Modifier.weight(1f),
                            accent = true
                        )
                    }
                }

                InviteSection(
                    title = "我的邀请码",
                    action = {
                        Button(
                            onClick = onGenerate,
                            enabled = !state.actionLoading,
                            colors = ButtonDefaults.buttonColors(containerColor = VpnGreen),
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(if (state.actionLoading) "生成中…" else "生成邀请码", fontSize = 13.sp)
                        }
                    }
                ) {
                    if (data.codes.isEmpty()) {
                        Text("暂无邀请码，点击上方按钮生成", color = themedTextSecondary(), fontSize = 14.sp)
                    } else {
                        data.codes.forEachIndexed { index, code ->
                            InviteCodeCard(
                                item = code,
                                link = buildInviteUrl(inviteLinkBase, code.code),
                                featured = index == 0,
                                onCopy = { text, label ->
                                    copyText(context, text)
                                    onCopied("$label 已复制")
                                }
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun InviteSection(
    title: String,
    action: (@Composable () -> Unit)? = null,
    content: @Composable () -> Unit
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Column(Modifier.padding(16.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(title, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = themedTextPrimary())
                action?.invoke()
            }
            Spacer(Modifier.height(12.dp))
            content()
        }
    }
}

@Composable
private fun StatCard(label: String, value: String, modifier: Modifier, accent: Boolean = false) {
    val primary = themedPrimary()
    Column(
        modifier
            .background(
                if (accent) themedPrimaryContainer() else themedSurfaceVariant(),
                RoundedCornerShape(10.dp)
            )
            .padding(12.dp)
    ) {
        Text(label, fontSize = 12.sp, color = themedTextSecondary())
        Text(value, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = if (accent) primary else themedTextPrimary())
    }
}

@Composable
private fun InviteCodeCard(
    item: InviteCode,
    link: String,
    featured: Boolean,
    onCopy: (String, String) -> Unit
) {
    val primary = themedPrimary()
    Column(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp)
            .background(
                if (featured) themedPrimaryContainer() else themedSurfaceVariant(),
                RoundedCornerShape(10.dp)
            )
            .padding(12.dp)
    ) {
        Text(
            if (featured) "我的邀请链接" else "邀请链接",
            fontSize = 13.sp,
            color = themedTextSecondary()
        )
        if (link.isNotBlank()) {
            Text(
                link,
                fontFamily = FontFamily.Monospace,
                fontSize = 13.sp,
                color = themedTextPrimary(),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(vertical = 6.dp)
            )
        } else {
            Text("无法生成链接，请检查远程配置 host_source 或 InviteLink", color = VpnRed, fontSize = 13.sp)
        }
        Text(
            "邀请码 ${item.code} · 访问 ${item.pv} 次 · ${formatDate(item.createdAt)}",
            fontSize = 12.sp,
            color = themedTextSecondary()
        )
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (link.isNotBlank()) {
                OutlinedButton(onClick = { onCopy(link, "邀请链接") }, shape = RoundedCornerShape(8.dp)) {
                    Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.height(16.dp))
                    Text("复制链接", modifier = Modifier.padding(start = 4.dp), fontSize = 13.sp)
                }
            }
            OutlinedButton(onClick = { onCopy(item.code, "邀请码") }, shape = RoundedCornerShape(8.dp)) {
                Text("复制码", fontSize = 13.sp)
            }
        }
    }
}

private fun formatMoney(amount: Double, symbol: String): String =
    "$symbol${"%.2f".format(Locale.US, amount)}"

private fun formatDate(ts: Long): String {
    if (ts <= 0) return "—"
    return SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.getDefault()).format(Date(ts * 1000))
}

private fun copyText(context: Context, text: String) {
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    cm.setPrimaryClip(ClipData.newPlainText("invite", text))
}
