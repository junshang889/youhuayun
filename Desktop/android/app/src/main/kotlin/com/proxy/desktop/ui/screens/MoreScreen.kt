package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import kotlinx.coroutines.launch
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.components.PageHeader
import com.proxy.desktop.ui.localization.appStr
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MoreScreen(
    state: AppUiState,
    appVersion: String,
    onOpenPreferences: () -> Unit,
    onOpenLogs: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
    ) {
        PageHeader(title = appStr("moreTitle"))
        MoreMenuItem(
            icon = Icons.Default.Settings,
            title = appStr("preferences"),
            subtitle = appStr("preferencesSubtitle"),
            onClick = onOpenPreferences
        )
        MoreMenuItem(
            icon = Icons.Default.BugReport,
            title = appStr("runtimeLogs"),
            subtitle = appStr("runtimeLogsSubtitle"),
            onClick = onOpenLogs
        )
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp),
            shape = RoundedCornerShape(16.dp),
            colors = CardDefaults.cardColors(containerColor = themedSurface()),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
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
                Text(
                    state.session.brandName ?: "VPN",
                    fontWeight = FontWeight.Medium,
                    fontSize = 15.sp,
                    color = themedTextPrimary()
                )
                Text(
                    "${appStr("version")} $appVersion",
                    color = themedTextSecondary(),
                    fontSize = 13.sp,
                    modifier = Modifier.padding(top = 4.dp)
                )
                Text(
                    "${appStr("nodes")}: ${state.nodes.size}  ·  VPN: ${if (state.vpnStatus.running) "ON" else "OFF"}",
                    color = themedTextSecondary(),
                    fontSize = 13.sp,
                    modifier = Modifier.padding(top = 6.dp)
                )
            }
        }
    }
}

@Composable
private fun MoreMenuItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 6.dp),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = themedSurface()),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
    ) {
        Row(
            Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = null, tint = themedPrimary())
            Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                Text(title, fontWeight = FontWeight.Medium, fontSize = 16.sp, color = themedTextPrimary())
                Text(subtitle, fontSize = 13.sp, color = themedTextSecondary(), modifier = Modifier.padding(top = 2.dp))
            }
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, contentDescription = null, tint = themedTextSecondary())
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LogsScreen(onBack: () -> Unit) {
    var logs by remember { mutableStateOf(com.proxy.desktop.util.AppLog.snapshot()) }
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()

    DisposableEffect(Unit) {
        val listener: (List<String>) -> Unit = { logs = it }
        com.proxy.desktop.util.AppLog.addListener(listener)
        onDispose { com.proxy.desktop.util.AppLog.removeListener(listener) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(themedBg())
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null, tint = themedPrimary())
            }
            Text(
                appStr("runtimeLogs"),
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = themedTextPrimary(),
                modifier = Modifier.weight(1f)
            )
            Text(
                appStr("clearLogs"),
                color = themedPrimary(),
                fontSize = 14.sp,
                modifier = Modifier
                    .clickable {
                        com.proxy.desktop.util.AppLog.clear()
                        logs = emptyList()
                    }
                    .padding(end = 16.dp)
            )
        }
        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp)
                .background(androidx.compose.ui.graphics.Color(0xFF1E1E1E), RoundedCornerShape(12.dp))
                .padding(10.dp)
        ) {
            if (logs.isEmpty()) {
                item {
                    Text(
                        appStr("logsEmpty"),
                        color = androidx.compose.ui.graphics.Color(0xFFAAAAAA),
                        fontSize = 12.sp,
                        fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace
                    )
                }
            } else {
                items(logs) { line ->
                    Text(
                        line,
                        color = androidx.compose.ui.graphics.Color(0xFFCCCCCC),
                        fontSize = 11.sp,
                        fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace,
                        modifier = Modifier.padding(vertical = 2.dp)
                    )
                }
            }
        }
        DisposableEffect(logs.size) {
            if (logs.isNotEmpty()) {
                scope.launch { listState.animateScrollToItem(logs.lastIndex) }
            }
            onDispose { }
        }
    }
}
