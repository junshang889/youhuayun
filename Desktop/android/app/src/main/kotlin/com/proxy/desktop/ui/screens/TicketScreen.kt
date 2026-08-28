package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.components.PageHeader
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedOnPrimary
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

/** 工单 Tab — 入口页，跳转在线客服 */
@Composable
fun TicketScreen(
    supportEnabled: Boolean,
    onOpenSupport: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
    ) {
        PageHeader(title = "工单")
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    if (supportEnabled) "需要帮助？提交工单或联系在线客服" else "暂未开通在线客服",
                    fontSize = 15.sp,
                    color = themedTextSecondary(),
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(20.dp))
                if (supportEnabled) {
                    Button(
                        onClick = onOpenSupport,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = themedPrimary(),
                            contentColor = themedOnPrimary()
                        )
                    ) {
                        Text("联系客服", fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                    }
                }
            }
        }
    }
}
