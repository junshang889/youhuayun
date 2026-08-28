package com.proxy.desktop.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.components.ConnectScreenBackground
import com.proxy.desktop.ui.components.ConnectTopActions
import com.proxy.desktop.ui.components.ConnectWorldMapBackground
import com.proxy.desktop.ui.components.ConnectionStatusBanner
import com.proxy.desktop.ui.components.ReferenceConnectButton
import com.proxy.desktop.ui.components.ReferenceMainCard
import com.proxy.desktop.ui.components.ReferenceNodeRow
import com.proxy.desktop.ui.components.ReferenceProxyModeRow
import com.proxy.desktop.ui.components.SpeedStatCard
import com.proxy.desktop.ui.components.SwitchHintBanner
import com.proxy.desktop.util.flagEmoji
import com.proxy.desktop.util.formatSpeedMbps
import com.proxy.desktop.util.shortNodeRegionLabel

/** 连接页 — 单屏固定布局，所有控件完整可见。 */
@Composable
fun ConnectScreen(
    state: AppUiState,
    onToggleVpn: () -> Unit,
    onOpenNodePicker: () -> Unit,
    onProxyModeChange: (String) -> Unit,
    onOpenNotice: (() -> Unit)?,
    onOpenPreferences: () -> Unit,
    onOpenProfile: () -> Unit,
    onDismissSwitchHint: () -> Unit,
    onShowMessage: (String) -> Unit = {}
) {
    val directMode = state.proxyMode == "direct"
    val running = state.vpnStatus.running && !directMode
    val nodeName = state.selectedNode.ifBlank { state.nodes.firstOrNull()?.name.orEmpty() }
    val nodeLabel = shortNodeRegionLabel(nodeName)
    val uploadMbps = formatSpeedMbps(state.traffic.up)
    val downloadMbps = formatSpeedMbps(state.traffic.down)
    val canConnect = state.session.isLoggedIn && state.nodes.isNotEmpty() && !directMode

    val uploadSamples = remember { mutableStateListOf<Float>() }
    val downloadSamples = remember { mutableStateListOf<Float>() }

    LaunchedEffect(state.traffic.up, state.traffic.down, running) {
        if (!running) {
            uploadSamples.clear()
            downloadSamples.clear()
            return@LaunchedEffect
        }
        val peak = maxOf(state.traffic.up, state.traffic.down, 256L * 1024).toFloat()
        uploadSamples.add((state.traffic.up / peak).coerceIn(0.05f, 1f))
        downloadSamples.add((state.traffic.down / peak).coerceIn(0.05f, 1f))
        while (uploadSamples.size > 24) uploadSamples.removeAt(0)
        while (downloadSamples.size > 24) downloadSamples.removeAt(0)
    }

    Box(Modifier.fillMaxSize()) {
        ConnectScreenBackground()

        Column(Modifier.fillMaxSize()) {
            ConnectTopActions(
                showBell = state.noticeEnabled && state.session.isLoggedIn,
                onLanguage = onOpenPreferences,
                onNotice = onOpenNotice,
                onProfile = onOpenProfile
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .padding(horizontal = 8.dp)
            ) {
                ConnectWorldMapBackground(
                    selectedNode = if (running) nodeName else "",
                    modifier = Modifier.fillMaxSize()
                )
                state.switchHint?.let { hint ->
                    SwitchHintBanner(
                        hint = hint,
                        onDismiss = onDismissSwitchHint,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(horizontal = 12.dp)
                    )
                }
            }

            ReferenceMainCard(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 16.dp, vertical = 4.dp)
            ) {
                Column(
                    modifier = Modifier.fillMaxHeight(),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        ConnectionStatusBanner(running = running, directMode = directMode)
                        ReferenceProxyModeRow(
                            proxyMode = state.proxyMode,
                            onModeChange = onProxyModeChange
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SpeedStatCard(
                                label = "上传",
                                value = if (running) uploadMbps else "0 Mbps",
                                accent = UploadBlue,
                                samples = uploadSamples.toList(),
                                showChart = running,
                                modifier = Modifier.weight(1f)
                            )
                            SpeedStatCard(
                                label = "下载",
                                value = if (running) downloadMbps else "0 Mbps",
                                accent = DownloadGreen,
                                samples = downloadSamples.toList(),
                                showChart = running,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        ReferenceNodeRow(
                            flag = flagEmoji(nodeName),
                            nodeLabel = nodeLabel,
                            onClick = onOpenNodePicker
                        )
                    }

                    ReferenceConnectButton(
                        running = running,
                        loading = state.loading,
                        directMode = directMode,
                        canConnect = canConnect,
                        onClick = onToggleVpn,
                        onDisabledClick = {
                            when {
                                directMode -> onShowMessage("直连模式下无法代理，请切换到「规则」或「全局」")
                                state.nodes.isEmpty() -> onShowMessage("暂无节点，请到个人中心刷新订阅")
                                else -> onShowMessage("无法连接，请检查账号与节点")
                            }
                        },
                        modifier = Modifier.padding(top = 8.dp)
                    )
                }
            }
        }
    }
}

private val UploadBlue = Color(0xFF3D7EFF)
private val DownloadGreen = Color(0xFF52C41A)
