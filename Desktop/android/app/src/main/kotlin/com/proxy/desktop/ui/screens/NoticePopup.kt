package com.proxy.desktop.ui.screens

import android.annotation.SuppressLint
import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import com.proxy.desktop.data.models.UserNotice
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.util.sanitizeNoticeHtml

@Composable
fun NoticePopup(
    notice: UserNotice?,
    onClose: () -> Unit
) {
    if (notice == null) return

    val primary = themedPrimary()
    Dialog(onDismissRequest = onClose) {
        Column(
            Modifier
                .fillMaxWidth()
                .background(themedSurface(), RoundedCornerShape(16.dp))
                .padding(16.dp)
        ) {
            androidx.compose.foundation.layout.Row(
                Modifier.fillMaxWidth(),
                verticalAlignment = androidx.compose.ui.Alignment.CenterVertically
            ) {
                Text(
                    notice.title.ifBlank { "公告" },
                    modifier = Modifier.weight(1f),
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    color = themedTextPrimary()
                )
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.Close, contentDescription = "关闭", tint = themedTextPrimary())
                }
            }
            NoticeHtmlBody(
                html = sanitizeNoticeHtml(notice.content),
                darkTheme = isSystemInDarkTheme(),
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 360.dp)
                    .padding(vertical = 8.dp)
            )
            Button(
                onClick = onClose,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(10.dp),
                colors = ButtonDefaults.buttonColors(containerColor = primary)
            ) {
                Text("我知道了")
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun NoticeHtmlBody(html: String, darkTheme: Boolean, modifier: Modifier = Modifier) {
    val textColor = if (darkTheme) "#E8ECF2" else "#333333"
    val wrapped = """
        <!DOCTYPE html><html><head>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <style>body{font-family:sans-serif;font-size:14px;line-height:1.6;color:$textColor;margin:0;padding:0;word-break:break-word;} img{max-width:100%;}</style>
        </head><body>$html</body></html>
    """.trimIndent()
    AndroidView(
        factory = { ctx ->
            WebView(ctx).apply {
                settings.javaScriptEnabled = false
                setBackgroundColor(android.graphics.Color.TRANSPARENT)
                loadDataWithBaseURL(null, wrapped, "text/html", "UTF-8", null)
            }
        },
        modifier = modifier
    )
}
