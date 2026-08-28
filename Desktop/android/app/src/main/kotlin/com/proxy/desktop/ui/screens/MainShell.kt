package com.proxy.desktop.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.proxy.desktop.data.models.Order
import com.proxy.desktop.data.models.Plan
import com.proxy.desktop.ui.AppUiState
import com.proxy.desktop.ui.MainTab
import com.proxy.desktop.ui.ShopTab
import com.proxy.desktop.util.delayLabelColor
import com.proxy.desktop.util.formatDelayLabel
import com.proxy.desktop.ui.components.ReferenceBottomNav
import com.proxy.desktop.ui.theme.themedBg
import com.proxy.desktop.ui.theme.themedPrimary
import com.proxy.desktop.ui.theme.themedSurface
import com.proxy.desktop.ui.theme.themedSurfaceVariant
import com.proxy.desktop.ui.theme.themedTextPrimary
import com.proxy.desktop.ui.theme.themedTextSecondary

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainShell(
    state: AppUiState,
    appVersion: String,
    onTab: (MainTab) -> Unit,
    onToggleVpn: () -> Unit,
    onOpenNodePicker: () -> Unit,
    onCloseNodePicker: () -> Unit,
    onSelectNode: (String) -> Unit,
    onDelayTest: () -> Unit,
    onProxyModeChange: (String) -> Unit,
    onDismissSwitchHint: () -> Unit,
    onShowMessage: (String) -> Unit,
    onLogout: () -> Unit,
    onRefreshAccount: () -> Unit,
    onOpenShop: (ShopTab) -> Unit,
    onBuyTraffic: () -> Unit,
    onOpenSupport: () -> Unit,
    onCloseShop: () -> Unit,
    onShopTab: (ShopTab) -> Unit,
    onReloadShop: () -> Unit,
    onBuyPlan: (Plan, String?) -> Unit,
    onRepayOrder: (Order) -> Unit,
    onCancelOrder: (Order) -> Unit,
    onCloseSupport: () -> Unit,
    onOpenBrowser: (String) -> Unit,
    onInvite: () -> Unit,
    onOpenNotice: () -> Unit,
    onCloseNotice: () -> Unit,
    onCloseSubscribeAlert: () -> Unit,
    onSubscribeAlertBuyPlan: () -> Unit,
    onSubscribeAlertBuyTraffic: () -> Unit,
    onCloseInvite: () -> Unit,
    onReloadInvite: () -> Unit,
    onGenerateInvite: () -> Unit,
    onInviteCopied: (String) -> Unit,
    onOpenPreferences: () -> Unit,
    onClosePreferences: () -> Unit,
    onUpdatePreferences: (com.proxy.desktop.data.preferences.UserPreferences) -> Unit,
    onOpenLogs: () -> Unit,
    onCloseLogs: () -> Unit,
    paySheet: @Composable () -> Unit
) {
    if (state.showNodePicker) {
        NodePickerSheet(
            state = state,
            onClose = onCloseNodePicker,
            onDelayTest = onDelayTest,
            onSelectNode = { name ->
                onSelectNode(name)
                onCloseNodePicker()
            }
        )
    }

    val overlayOpen = state.showShop || state.showInvite || state.showPreferences || state.showLogs

    Box(Modifier.fillMaxSize()) {
        Scaffold(
            containerColor = themedBg(),
            bottomBar = {
                if (!overlayOpen) {
                    ReferenceBottomNav(current = state.currentTab, onTab = onTab)
                }
            }
        ) { padding ->
            Box(
                Modifier
                    .fillMaxSize()
                    .padding(padding)
            ) {
                when (state.currentTab) {
                    MainTab.Connect -> ConnectScreen(
                        state = state,
                        onToggleVpn = onToggleVpn,
                        onOpenNodePicker = onOpenNodePicker,
                        onProxyModeChange = onProxyModeChange,
                        onOpenNotice = onOpenNotice,
                        onOpenPreferences = onOpenPreferences,
                        onOpenProfile = { onTab(MainTab.Profile) },
                        onDismissSwitchHint = onDismissSwitchHint,
                        onShowMessage = onShowMessage
                    )
                    MainTab.Shop -> ShopScreen(
                        state = state.shop,
                        embedded = true,
                        onBack = { onTab(MainTab.Connect) },
                        onTab = onShopTab,
                        onReload = onReloadShop,
                        onBuyPlan = onBuyPlan,
                        onRepayOrder = onRepayOrder,
                        onCancelOrder = onCancelOrder
                    )
                    MainTab.Usage -> UsageScreen(state = state)
                    MainTab.Ticket -> TicketScreen(
                        supportEnabled = state.hasOnlineSupport,
                        onOpenSupport = onOpenSupport
                    )
                    MainTab.Profile -> ProfileScreen(
                        state = state,
                        appVersion = appVersion,
                        onRefresh = onRefreshAccount,
                        onLogout = onLogout,
                        onOpenShop = { onOpenShop(ShopTab.Plans) },
                        onOpenOrders = { onOpenShop(ShopTab.Orders) },
                        onInvite = onInvite,
                        onBuyTraffic = onBuyTraffic,
                        onOpenSupport = onOpenSupport,
                        onOpenPreferences = onOpenPreferences,
                        onOpenLogs = onOpenLogs
                    )
                }
            }
        }

        if (state.showPreferences) {
            PreferencesScreen(
                preferences = state.preferences,
                onBack = onClosePreferences,
                onChange = onUpdatePreferences
            )
        }

        if (state.showLogs) {
            LogsScreen(onBack = onCloseLogs)
        }

        if (state.showShop) {
            ShopScreen(
                state = state.shop,
                onBack = onCloseShop,
                onTab = onShopTab,
                onReload = onReloadShop,
                onBuyPlan = onBuyPlan,
                onRepayOrder = onRepayOrder,
                onCancelOrder = onCancelOrder
            )
        }

        if (state.showInvite) {
            InviteScreen(
                visible = true,
                state = state.invite,
                inviteLinkBase = state.inviteLinkBase,
                onBack = onCloseInvite,
                onReload = onReloadInvite,
                onGenerate = onGenerateInvite,
                onCopied = onInviteCopied
            )
        }

        NoticePopup(notice = state.popupNotice, onClose = onCloseNotice)

        SubscribeAlertPopup(
            kind = state.subscribeAlert,
            onClose = onCloseSubscribeAlert,
            onBuyPlan = onSubscribeAlertBuyPlan,
            onBuyTraffic = onSubscribeAlertBuyTraffic
        )

        SupportSheet(
            visible = state.showSupport,
            url = state.supportUrl,
            loading = state.supportLoading,
            error = if (!state.supportLoading && state.supportUrl == null && state.showSupport) "未配置在线客服" else null,
            onClose = onCloseSupport,
            onOpenBrowser = onOpenBrowser
        )

        paySheet()
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NodePickerSheet(
    state: AppUiState,
    onClose: () -> Unit,
    onDelayTest: () -> Unit,
    onSelectNode: (String) -> Unit
) {
    val delayTest = state.delayTest
    val testing = delayTest?.running == true
    val testingNodes = delayTest?.testingNodes ?: emptySet()
    val progress = if (delayTest != null && delayTest.total > 0) {
        delayTest.done.toFloat() / delayTest.total
    } else {
        0f
    }

    ModalBottomSheet(
        onDismissRequest = onClose,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = themedSurface()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("选择节点", fontWeight = FontWeight.Bold, fontSize = 18.sp, color = themedTextPrimary())
            TextButton(onClick = onDelayTest, enabled = state.nodes.isNotEmpty() && !testing) {
                Text(
                    if (testing) "${delayTest?.done ?: 0}/${delayTest?.total ?: 0}" else "测速",
                    color = themedPrimary(),
                    fontWeight = FontWeight.Medium
                )
            }
        }
        if (testing) {
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp),
                color = themedPrimary(),
                trackColor = themedSurfaceVariant()
            )
            Spacer(Modifier.height(8.dp))
        }
        LazyColumn(contentPadding = PaddingValues(bottom = 32.dp)) {
            if (state.nodes.isEmpty()) {
                item {
                    Column(Modifier.padding(horizontal = 20.dp, vertical = 16.dp)) {
                        Text("暂无节点", color = themedTextPrimary(), fontWeight = FontWeight.Medium)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "请在个人中心刷新订阅",
                            color = themedTextSecondary(),
                            fontSize = 14.sp
                        )
                    }
                }
            } else {
                item {
                    NodePickerRow(
                        name = "自动选择",
                        selected = state.selectedNode.isBlank() ||
                            state.selectedNode == state.nodes.firstOrNull()?.name,
                        delay = state.nodes.firstOrNull()?.delay,
                        testing = testing && state.nodes.firstOrNull()?.name?.let(testingNodes::contains) == true,
                        onClick = { state.nodes.firstOrNull()?.name?.let(onSelectNode) }
                    )
                }
                items(state.nodes, key = { it.name }) { node ->
                    NodePickerRow(
                        name = node.name,
                        selected = node.name == state.selectedNode,
                        delay = node.delay,
                        testing = testing && node.name in testingNodes,
                        onClick = { onSelectNode(node.name) }
                    )
                }
            }
        }
    }
}

@Composable
private fun NodePickerRow(
    name: String,
    selected: Boolean,
    delay: Int? = null,
    testing: Boolean = false,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 20.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            if (selected) "✓ $name" else name,
            modifier = Modifier.weight(1f),
            color = if (selected) themedPrimary() else themedTextPrimary(),
            fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
            fontSize = 16.sp
        )
        if (delay != null || testing) {
            Spacer(Modifier.width(12.dp))
            Text(
                formatDelayLabel(delay, testing),
                color = delayLabelColor(delay, testing),
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium
            )
        }
    }
}
