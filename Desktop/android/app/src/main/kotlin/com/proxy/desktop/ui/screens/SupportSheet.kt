package com.proxy.desktop.ui.screens

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary
import kotlinx.coroutines.delay

@Composable
fun SupportSheet(
    visible: Boolean,
    url: String?,
    loading: Boolean,
    error: String?,
    onClose: () -> Unit,
    onOpenBrowser: (String) -> Unit
) {
    if (!visible) return

    val primary = themedPrimary()
    Dialog(
        onDismissRequest = onClose,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Column(
            Modifier
                .fillMaxSize()
                .background(themedBg())
        ) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(Modifier.weight(1f).padding(start = 8.dp)) {
                    Text("在线客服", fontWeight = FontWeight.Bold, fontSize = 18.sp, color = themedTextPrimary())
                    Text("有问题可直接咨询客服", fontSize = 13.sp, color = themedTextSecondary())
                }
                url?.let {
                    TextButton(onClick = { onOpenBrowser(it) }) {
                        Icon(Icons.Default.OpenInBrowser, contentDescription = null, tint = primary)
                        Text("浏览器", color = primary)
                    }
                }
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.Close, contentDescription = "关闭", tint = themedTextPrimary())
                }
            }
            Box(Modifier.fillMaxSize()) {
                when {
                    loading -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = primary)
                    }
                    !error.isNullOrBlank() -> Column(
                        Modifier
                            .fillMaxSize()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(error, color = Color(0xFFE53935))
                        url?.let {
                            TextButton(onClick = { onOpenBrowser(it) }) {
                                Text("在浏览器中打开", color = primary)
                            }
                        }
                    }
                    !url.isNullOrBlank() -> SupportWebView(url = url, onOpenBrowser = onOpenBrowser)
                }
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun SupportWebView(url: String, onOpenBrowser: (String) -> Unit) {
    val context = LocalContext.current
    val primary = themedPrimary()
    var pageLoading by remember(url) { mutableStateOf(true) }
    var pageError by remember(url) { mutableStateOf<String?>(null) }

    DisposableEffect(url) {
        pageLoading = true
        pageError = null
        onDispose { }
    }

    LaunchedEffectTimeout(url) {
        if (pageLoading) {
            pageError = "客服页面加载超时，请尝试浏览器打开"
            pageLoading = false
        }
    }

    Box(Modifier.fillMaxSize()) {
        AndroidView(
            factory = {
                WebView(context).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.loadWithOverviewMode = true
                    settings.useWideViewPort = true
                    webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView?, finishedUrl: String?) {
                            pageLoading = false
                        }

                        override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                            val target = request?.url?.toString().orEmpty()
                            if (target.startsWith("http") && target != url && request?.isForMainFrame == true) {
                                onOpenBrowser(target)
                                return true
                            }
                            return false
                        }
                    }
                    loadUrl(url)
                }
            },
            modifier = Modifier.fillMaxSize()
        )
        if (pageLoading) {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = primary)
            }
        }
        pageError?.let { msg ->
            Box(
                Modifier
                    .fillMaxSize()
                    .background(themedSurface().copy(alpha = 0.92f)),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(msg, color = Color(0xFFE53935), modifier = Modifier.padding(16.dp))
                    TextButton(onClick = { onOpenBrowser(url) }) {
                        Text("浏览器打开", color = primary)
                    }
                }
            }
        }
    }
}

@Composable
private fun LaunchedEffectTimeout(url: String, onTimeout: () -> Unit) {
    androidx.compose.runtime.LaunchedEffect(url) {
        delay(25_000)
        onTimeout()
    }
}

fun openExternalUrl(context: android.content.Context, url: String) {
    runCatching {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
    }
}
