package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import com.proxy.desktop.util.SubscribeAlertKind

@Composable
fun SubscribeAlertPopup(
    kind: SubscribeAlertKind?,
    onClose: () -> Unit,
    onBuyPlan: () -> Unit,
    onBuyTraffic: () -> Unit
) {
    if (kind == null) return

    val primary = themedPrimary()
    val (title, body) = when (kind) {
        SubscribeAlertKind.Expired -> "套餐已到期" to "您的订阅已到期或未购买套餐，请购买套餐后继续使用。"
        SubscribeAlertKind.Traffic -> "流量已用尽" to "当前套餐流量已用尽，请购买流量重置包或续费套餐。"
    }

    Dialog(onDismissRequest = onClose) {
        Column(
            Modifier
                .fillMaxWidth()
                .background(themedSurface(), RoundedCornerShape(16.dp))
                .padding(20.dp)
        ) {
            Text(title, fontWeight = FontWeight.Bold, fontSize = 18.sp, color = themedTextPrimary())
            Text(
                body,
                modifier = Modifier.padding(top = 12.dp, bottom = 20.dp),
                fontSize = 14.sp,
                color = themedTextSecondary(),
                lineHeight = 22.sp
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = androidx.compose.ui.Alignment.CenterVertically
            ) {
                TextButton(onClick = onClose) {
                    Text("稍后再说", color = themedTextSecondary())
                }
                if (kind == SubscribeAlertKind.Traffic) {
                    OutlinedButton(
                        onClick = onBuyTraffic,
                        modifier = Modifier.padding(start = 4.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = primary)
                    ) {
                        Text("购买流量")
                    }
                }
                Button(
                    onClick = onBuyPlan,
                    modifier = Modifier.padding(start = 8.dp),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = primary)
                ) {
                    Text(if (kind == SubscribeAlertKind.Expired) "购买套餐" else "续费套餐")
                }
            }
        }
    }
}
