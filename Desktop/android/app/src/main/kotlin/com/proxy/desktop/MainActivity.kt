package com.proxy.desktop

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.net.VpnService
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import com.proxy.desktop.ui.AppViewModel
import com.proxy.desktop.ui.screens.LoginScreen
import com.proxy.desktop.ui.screens.MainShell
import com.proxy.desktop.ui.screens.RegisterScreen
import com.proxy.desktop.ui.screens.PlanPaySheet
import com.proxy.desktop.ui.screens.openExternalUrl
import com.proxy.desktop.ui.theme.VpnTheme

class MainActivity : ComponentActivity() {
    private val viewModel: AppViewModel by viewModels()
    private var pendingVpnAction: (() -> Unit)? = null

    override fun onResume() {
        super.onResume()
        viewModel.syncOnForeground()
    }

    private val notificationPermission = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            requestVpnPermissionThenRun()
        } else {
            pendingVpnAction = null
            viewModel.showPlaceholder("需要通知权限才能启动 VPN 前台服务")
        }
    }

    private val vpnPermission = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            pendingVpnAction?.invoke()
        } else {
            viewModel.showPlaceholder("需要 VPN 权限才能连接")
        }
        pendingVpnAction = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val state by viewModel.state.collectAsState()
            VpnTheme(preferences = state.preferences) {
                val snackbar = remember { SnackbarHostState() }
                val context = LocalContext.current
                val appVersion = remember {
                    runCatching {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                            packageManager.getPackageInfo(
                                packageName,
                                PackageManager.PackageInfoFlags.of(0)
                            ).versionName
                        } else {
                            @Suppress("DEPRECATION")
                            packageManager.getPackageInfo(packageName, 0).versionName
                        }
                    }.getOrNull() ?: "0.1.0"
                }

                LaunchedEffect(state.error, state.info) {
                    state.error?.let {
                        snackbar.showSnackbar(it)
                        viewModel.clearMessage()
                    }
                    state.info?.let {
                        snackbar.showSnackbar(it)
                        viewModel.clearMessage()
                    }
                }

                Scaffold(snackbarHost = { SnackbarHost(snackbar) }) { padding ->
                    Surface(Modifier.fillMaxSize().padding(padding)) {
                        when {
                            state.session.isLoggedIn -> MainShell(
                                state = state,
                                appVersion = appVersion,
                                onTab = viewModel::setTab,
                                onToggleVpn = { ensurePermissionsThenConnect() },
                                onOpenNodePicker = viewModel::openNodePicker,
                                onCloseNodePicker = viewModel::closeNodePicker,
                                onSelectNode = viewModel::selectNode,
                                onDelayTest = viewModel::delayTest,
                                onProxyModeChange = viewModel::setProxyMode,
                                onDismissSwitchHint = viewModel::clearSwitchHint,
                                onShowMessage = viewModel::showInfo,
                                onLogout = viewModel::logout,
                                onRefreshAccount = viewModel::refreshAccount,
                                onOpenShop = viewModel::openShop,
                                onBuyTraffic = viewModel::buyTraffic,
                                onOpenSupport = viewModel::openSupport,
                                onCloseShop = viewModel::closeShop,
                                onShopTab = viewModel::setShopTab,
                                onReloadShop = viewModel::reloadShop,
                                onBuyPlan = viewModel::openPay,
                                onRepayOrder = viewModel::openRepay,
                                onCancelOrder = viewModel::cancelOrder,
                                onCloseSupport = viewModel::closeSupport,
                                onOpenBrowser = { url -> openExternalUrl(context, url) },
                                onInvite = viewModel::openInvite,
                                onOpenNotice = viewModel::openNoticeManual,
                                onCloseNotice = viewModel::closeNotice,
                                onCloseSubscribeAlert = viewModel::closeSubscribeAlert,
                                onSubscribeAlertBuyPlan = viewModel::onSubscribeAlertBuyPlan,
                                onSubscribeAlertBuyTraffic = viewModel::onSubscribeAlertBuyTraffic,
                                onCloseInvite = viewModel::closeInvite,
                                onReloadInvite = viewModel::reloadInvite,
                                onGenerateInvite = viewModel::generateInviteCode,
                                onInviteCopied = viewModel::showInfo,
                                onOpenPreferences = viewModel::openPreferences,
                                onClosePreferences = viewModel::closePreferences,
                                onUpdatePreferences = viewModel::updatePreferences,
                                onOpenLogs = viewModel::openLogs,
                                onCloseLogs = viewModel::closeLogs,
                                paySheet = {
                                    PlanPaySheet(
                                        visible = state.pay.visible,
                                        plan = state.pay.plan,
                                        fixedPeriod = state.pay.fixedPeriod,
                                        repayOrder = state.pay.repayOrder,
                                        onDismiss = viewModel::closePay,
                                        onVerifyCoupon = viewModel::verifyCoupon,
                                        onCreateOrder = viewModel::createOrder,
                                        onGetPaymentMethods = viewModel::getPaymentMethods,
                                        onCheckout = viewModel::checkoutOrder,
                                        onCheckStatus = viewModel::checkOrderStatus,
                                        onCompletePayment = { tradeNo -> viewModel.completePayment(tradeNo) },
                                        onOpenPaymentUrl = { url -> openExternalUrl(context, url) },
                                        onSuccess = viewModel::onPaySuccess
                                    )
                                }
                            )
                            state.showRegister -> RegisterScreen(
                                brandName = state.session.brandName,
                                bootstrapLoading = state.bootstrapLoading,
                                state = state.register,
                                onBack = viewModel::closeRegister,
                                onRegister = viewModel::register,
                                onSendEmailCode = viewModel::sendRegisterEmailCode
                            )
                            else -> LoginScreen(
                                state = state,
                                onLogin = viewModel::login,
                                onRegister = viewModel::openRegister,
                                onForgotPassword = { viewModel.showPlaceholder("忘记密码") }
                            )
                        }
                    }
                }
            }
        }
    }

    private fun ensurePermissionsThenConnect() {
        pendingVpnAction = { viewModel.toggleVpn() }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                return
            }
        }
        requestVpnPermissionThenRun()
    }

    private fun requestVpnPermissionThenRun() {
        val intent = VpnService.prepare(this)
        if (intent != null) {
            vpnPermission.launch(intent)
        } else {
            pendingVpnAction?.invoke()
            pendingVpnAction = null
        }
    }
}
