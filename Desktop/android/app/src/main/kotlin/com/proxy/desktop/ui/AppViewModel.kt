package com.proxy.desktop.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.proxy.desktop.data.models.GuestConfig
import com.proxy.desktop.data.models.Order
import com.proxy.desktop.data.models.PanelSession
import com.proxy.desktop.data.models.Plan
import com.proxy.desktop.data.models.ProxyNode
import com.proxy.desktop.data.models.DelayTestState
import com.proxy.desktop.data.models.TrafficSnapshot
import com.proxy.desktop.data.models.UserNotice
import com.proxy.desktop.data.models.VpnStatus
import com.proxy.desktop.data.preferences.UserPreferences
import com.proxy.desktop.domain.PanelController
import com.proxy.desktop.ui.screens.InviteUiState
import com.proxy.desktop.ui.localization.AppStrings
import com.proxy.desktop.util.SubscribeAlertKind
import com.proxy.desktop.util.isSubscribeExpired
import com.proxy.desktop.util.isTrafficExhausted
import com.proxy.desktop.util.resolveSubscribeAlert
import com.proxy.desktop.util.subscribeAlertKey
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeout

enum class MainTab { Connect, Shop, Usage, Ticket, Profile }

enum class ShopTab { Plans, Orders }

data class RegisterUiState(
    val guestConfig: GuestConfig = GuestConfig(),
    val guestConfigLoading: Boolean = false,
    val loading: Boolean = false,
    val sendCodeLoading: Boolean = false,
    val codeCountdown: Int = 0
)

data class ShopUiState(
    val tab: ShopTab = ShopTab.Plans,
    val loading: Boolean = false,
    val plans: List<Plan> = emptyList(),
    val orders: List<Order> = emptyList(),
    val balance: Long? = null,
    val error: String? = null
)

data class PayUiState(
    val visible: Boolean = false,
    val plan: Plan? = null,
    val fixedPeriod: String? = null,
    val repayOrder: Order? = null
)

data class AppUiState(
    val loading: Boolean = false,
    val bootstrapLoading: Boolean = true,
    val showRegister: Boolean = false,
    val register: RegisterUiState = RegisterUiState(),
    val session: PanelSession = PanelSession(),
    val nodes: List<ProxyNode> = emptyList(),
    val selectedNode: String = "",
    val vpnStatus: VpnStatus = VpnStatus(),
    val traffic: TrafficSnapshot = TrafficSnapshot(),
    val currentTab: MainTab = MainTab.Connect,
    val showNodePicker: Boolean = false,
    val delayTest: DelayTestState? = null,
    val accountRefreshing: Boolean = false,
    val hasOnlineSupport: Boolean = false,
    val noticeEnabled: Boolean = false,
    val popupNotice: UserNotice? = null,
    val subscribeAlert: SubscribeAlertKind? = null,
    val preferences: UserPreferences = UserPreferences(),
    val showPreferences: Boolean = false,
    val showLogs: Boolean = false,
    val inviteLinkBase: String = "",
    val showInvite: Boolean = false,
    val invite: InviteUiState = InviteUiState(),
    val showShop: Boolean = false,
    val shop: ShopUiState = ShopUiState(),
    val pay: PayUiState = PayUiState(),
    val showSupport: Boolean = false,
    val supportUrl: String? = null,
    val supportLoading: Boolean = false,
    val proxyMode: String = "rule",
    val userBalance: Long? = null,
    val switchHint: String? = null,
    val error: String? = null,
    val info: String? = null,
    /** 登录页预填邮箱（rememberLogin 时持久化） */
    val loginEmail: String = "",
    val rememberLogin: Boolean = true
)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val controller = PanelController(app)
    private var codeCountdownJob: kotlinx.coroutines.Job? = null
    private var accountSyncTick = 0
    private var subscribeRefreshTick = 0

    /** 与 Electron Desktop 对齐：每 10 分钟完整刷新订阅 YAML */
    private companion object {
        const val ACCOUNT_SYNC_INTERVAL_SEC = 60
        const val SUBSCRIBE_REFRESH_INTERVAL_SEC = 10 * 60
    }

    private val _state = MutableStateFlow(AppUiState(preferences = controller.loadUserPreferences()))
    val state: StateFlow<AppUiState> = _state.asStateFlow()

    init {
        viewModelScope.launch {
            controller.init()
            val hasApi = !controller.getSession().apiBaseUrl.isNullOrBlank()
            if (hasApi) {
                refresh(bootstrapDone = true)
            }

            val refreshJob = launch {
                try {
                    withTimeout(20_000) {
                        controller.refreshRemoteConfig()
                    }
                } catch (e: Exception) {
                    if (controller.getSession().apiBaseUrl.isNullOrBlank()) {
                        _state.update {
                            it.copy(error = e.message ?: "配置加载失败，请检查网络后重试")
                        }
                    }
                } finally {
                    refresh(bootstrapDone = true)
                }
            }

            if (!hasApi) {
                refreshJob.join()
            }

            if (controller.getSession().isLoggedIn) {
                refresh(bootstrapDone = true)
                loadUserBalanceIntoState()
                evaluateSubscribeAlert()
                launch {
                    runCatching { controller.syncSubscribeIfLoggedIn(force = false) }
                        .onFailure { e -> _state.update { s -> s.copy(error = e.message) } }
                    refresh(bootstrapDone = true)
                    tryShowPopupNotice()
                    evaluateSubscribeAlert()
                }
            }
        }

        viewModelScope.launch {
            while (isActive) {
                runCatching { controller.vpn.syncRunningState() }
                if (_state.value.session.isLoggedIn) {
                    accountSyncTick++
                    subscribeRefreshTick++
                    if (accountSyncTick >= ACCOUNT_SYNC_INTERVAL_SEC) {
                        accountSyncTick = 0
                        runCatching { controller.syncAccount() }
                        runCatching { loadUserBalanceIntoState() }
                        refresh(bootstrapDone = true)
                        evaluateSubscribeAlert()
                    }
                    if (subscribeRefreshTick >= SUBSCRIBE_REFRESH_INTERVAL_SEC) {
                        subscribeRefreshTick = 0
                        runCatching {
                            controller.syncSubscribeIfLoggedIn(force = true)
                        }
                        refresh(bootstrapDone = true)
                    }
                } else {
                    accountSyncTick = 0
                    subscribeRefreshTick = 0
                }
                val status = controller.vpn.getStatus()
                val traffic = if (status.running) {
                    runCatching { controller.vpn.getTraffic() }.getOrDefault(TrafficSnapshot())
                } else {
                    TrafficSnapshot()
                }
                _state.update { it.copy(vpnStatus = status, traffic = traffic) }
                delay(1_000)
            }
        }
    }

    fun refresh(bootstrapDone: Boolean = false) {
        _state.update {
            it.copy(
                loading = false,
                session = controller.getSession(),
                nodes = controller.getProxyState().nodes,
                selectedNode = controller.getProxyState().selectedNode,
                delayTest = controller.getDelayTestState(),
                vpnStatus = controller.vpn.getStatus(),
                hasOnlineSupport = controller.hasOnlineSupport(),
                noticeEnabled = controller.isNoticeEnabled(),
                inviteLinkBase = controller.getInviteLinkBase(),
                proxyMode = controller.getProxyMode(),
                loginEmail = controller.getLoginFormEmail(),
                rememberLogin = controller.getRememberLogin()
            ).let { s ->
                if (bootstrapDone) s.copy(bootstrapLoading = false) else s
            }
        }
        evaluateSubscribeAlert()
    }

    /** 应用回到前台时轻量同步账号（对齐 Electron 窗口 focus） */
    fun syncOnForeground() {
        viewModelScope.launch {
            if (!_state.value.session.isLoggedIn) return@launch
            runCatching { controller.syncAccount() }
            runCatching { loadUserBalanceIntoState() }
            refresh(bootstrapDone = true)
            evaluateSubscribeAlert()
            accountSyncTick = 0
        }
    }

    private suspend fun loadUserBalanceIntoState() {
        if (!controller.getSession().isLoggedIn) return
        val balance = runCatching { controller.getUserInfo().balance }.getOrNull()
        _state.update { it.copy(userBalance = balance) }
    }

    private fun evaluateSubscribeAlert(force: Boolean = false) {
        val session = _state.value.session
        if (!session.isLoggedIn) {
            controller.clearDismissedSubscribeAlert()
            _state.update { it.copy(subscribeAlert = null) }
            return
        }
        val sub = session.subscribe
        val kind = resolveSubscribeAlert(sub)
        if (kind == null || sub == null) {
            controller.clearDismissedSubscribeAlert()
            _state.update { it.copy(subscribeAlert = null) }
            return
        }
        val key = subscribeAlertKey(sub, kind)
        if (!force && controller.getDismissedSubscribeAlertKey() == key) return
        _state.update { it.copy(subscribeAlert = kind) }
    }

    private fun openSubscribeAlert(kind: SubscribeAlertKind, force: Boolean = false) {
        val sub = _state.value.session.subscribe ?: return
        val key = subscribeAlertKey(sub, kind)
        if (!force && controller.getDismissedSubscribeAlertKey() == key) return
        _state.update { it.copy(subscribeAlert = kind) }
    }

    fun closeSubscribeAlert() {
        val sub = _state.value.session.subscribe
        val kind = resolveSubscribeAlert(sub)
        if (sub != null && kind != null) {
            controller.dismissSubscribeAlert(subscribeAlertKey(sub, kind))
        }
        _state.update { it.copy(subscribeAlert = null) }
    }

    fun onSubscribeAlertBuyPlan() {
        closeSubscribeAlert()
        openShop(ShopTab.Plans)
    }

    fun onSubscribeAlertBuyTraffic() {
        closeSubscribeAlert()
        viewModelScope.launch {
            val planId = _state.value.session.subscribe?.planId
            if (planId == null) {
                openShop(ShopTab.Plans)
                return@launch
            }
            runCatching { controller.fetchPlans() }
                .onSuccess { plans ->
                    val plan = plans.find { it.id == planId }
                    if (plan != null && (plan.resetPrice ?: 0) > 0) {
                        openPay(plan, "reset_price")
                    } else {
                        openShop(ShopTab.Plans)
                        _state.update { it.copy(info = "当前套餐暂不支持单独购买流量") }
                    }
                }
                .onFailure { e ->
                    openShop(ShopTab.Plans)
                    _state.update { it.copy(error = e.message) }
                }
        }
    }

    fun login(email: String, password: String, rememberLogin: Boolean = true) {
        viewModelScope.launch {
            _state.update { it.copy(loading = true, error = null) }
            runCatching {
                controller.login(email, password, apiBaseUrl = null, rememberLogin = rememberLogin)
            }.onSuccess {
                refresh(bootstrapDone = true)
                loadUserBalanceIntoState()
                val count = controller.getProxyState().nodes.size
                _state.update { s ->
                    s.copy(
                        info = if (count > 0) "登录成功，已加载 $count 个节点" else "登录成功，但未获取到节点",
                        currentTab = MainTab.Connect
                    )
                }
                tryShowPopupNotice()
                evaluateSubscribeAlert()
            }.onFailure { e ->
                _state.update { it.copy(loading = false, error = e.message) }
            }
        }
    }

    fun openRegister() {
        _state.update {
            it.copy(
                showRegister = true,
                error = null,
                register = RegisterUiState()
            )
        }
        loadGuestConfig()
    }

    fun closeRegister() {
        codeCountdownJob?.cancel()
        _state.update {
            it.copy(
                showRegister = false,
                register = RegisterUiState()
            )
        }
    }

    private fun loadGuestConfig() {
        viewModelScope.launch {
            _state.update {
                it.copy(register = it.register.copy(guestConfigLoading = true, guestConfig = GuestConfig()))
            }
            runCatching {
                controller.fetchGuestConfig()
            }.onSuccess { config ->
                _state.update {
                    it.copy(register = it.register.copy(guestConfigLoading = false, guestConfig = config))
                }
            }.onFailure { e ->
                _state.update {
                    it.copy(
                        register = it.register.copy(guestConfigLoading = false),
                        error = e.message ?: "加载注册配置失败"
                    )
                }
            }
        }
    }

    fun sendRegisterEmailCode(email: String) {
        viewModelScope.launch {
            _state.update { it.copy(register = it.register.copy(sendCodeLoading = true), error = null) }
            runCatching {
                controller.sendEmailVerify(email)
            }.onSuccess {
                _state.update {
                    it.copy(
                        info = "验证码已发送",
                        register = it.register.copy(sendCodeLoading = false, codeCountdown = 60)
                    )
                }
                startEmailCodeCountdown()
            }.onFailure { e ->
                _state.update {
                    it.copy(
                        register = it.register.copy(sendCodeLoading = false),
                        error = e.message ?: "发送验证码失败"
                    )
                }
            }
        }
    }

    private fun startEmailCodeCountdown() {
        codeCountdownJob?.cancel()
        codeCountdownJob = viewModelScope.launch {
            while (_state.value.register.codeCountdown > 0) {
                delay(1_000)
                _state.update {
                    it.copy(register = it.register.copy(codeCountdown = it.register.codeCountdown - 1))
                }
            }
        }
    }

    fun register(
        email: String,
        password: String,
        inviteCode: String?,
        emailCode: String?
    ) {
        viewModelScope.launch {
            val guest = _state.value.register.guestConfig
            _state.update { it.copy(register = it.register.copy(loading = true), error = null) }
            runCatching {
                controller.register(
                    email = email,
                    password = password,
                    inviteCode = inviteCode,
                    emailCode = if (guest.isEmailVerify) emailCode else null,
                    apiBaseUrl = null
                )
            }.onSuccess {
                refresh(bootstrapDone = true)
                val count = controller.getProxyState().nodes.size
                _state.update { s ->
                    s.copy(
                        showRegister = false,
                        register = RegisterUiState(),
                        info = when {
                            count > 0 -> "注册成功，已加载 $count 个节点"
                            else -> "注册成功，请前往商店购买套餐后刷新订阅"
                        },
                        currentTab = MainTab.Connect
                    )
                }
                tryShowPopupNotice()
                evaluateSubscribeAlert()
            }.onFailure { e ->
                _state.update {
                    it.copy(
                        register = it.register.copy(loading = false),
                        error = e.message ?: "注册失败"
                    )
                }
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            controller.logout()
            refresh(bootstrapDone = true)
            _state.update {
                it.copy(
                    currentTab = MainTab.Connect,
                    showNodePicker = false,
                    showShop = false,
                    pay = PayUiState(),
                    showSupport = false,
                    showInvite = false,
                    invite = InviteUiState(),
                    popupNotice = null,
                    subscribeAlert = null
                )
            }
        }
    }

    fun selectNode(name: String) {
        viewModelScope.launch {
            controller.selectNode(name)
            refresh(bootstrapDone = true)
        }
    }

    fun toggleVpn() {
        viewModelScope.launch {
            val sub = _state.value.session.subscribe
            if (sub != null && isSubscribeExpired(sub)) {
                openSubscribeAlert(SubscribeAlertKind.Expired, force = true)
                _state.update { it.copy(error = "套餐已到期，请先购买套餐") }
                return@launch
            }
            if (sub != null && isTrafficExhausted(sub)) {
                openSubscribeAlert(SubscribeAlertKind.Traffic, force = true)
                _state.update { it.copy(error = "流量已用尽，请购买流量或续费套餐") }
                return@launch
            }
            _state.update { it.copy(loading = true, error = null) }
            try {
                withTimeout(120_000) {
                    com.proxy.desktop.util.AppLog.d("toggleVpn", "begin")
                    controller.toggleVpn()
                    controller.vpn.syncRunningState()
                }
                refresh(bootstrapDone = true)
                _state.update { it.copy(loading = false) }
                com.proxy.desktop.util.AppLog.d("toggleVpn", "done")
            } catch (e: Exception) {
                com.proxy.desktop.util.AppLog.e("toggleVpn", e)
                _state.update { it.copy(loading = false, error = e.message ?: "连接超时或失败") }
            }
        }
    }

    fun setTab(tab: MainTab) {
        _state.update { it.copy(currentTab = tab, showShop = false) }
        if (tab == MainTab.Shop) {
            reloadShop()
        }
    }

    fun openPreferences() {
        _state.update { it.copy(showPreferences = true) }
    }

    fun closePreferences() {
        _state.update { it.copy(showPreferences = false) }
    }

    fun openLogs() {
        _state.update { it.copy(showLogs = true) }
    }

    fun closeLogs() {
        _state.update { it.copy(showLogs = false) }
    }

    fun updatePreferences(preferences: UserPreferences) {
        controller.saveUserPreferences(preferences)
        _state.update { it.copy(preferences = preferences, info = AppStrings.get(preferences.language, "saved")) }
    }

    fun openNodePicker() {
        _state.update { it.copy(showNodePicker = true) }
        delayTest(auto = true)
    }

    fun closeNodePicker() {
        _state.update { it.copy(showNodePicker = false) }
    }

    fun delayTest(auto: Boolean = false) {
        if (_state.value.delayTest?.running == true) return
        if (_state.value.nodes.isEmpty()) return
        viewModelScope.launch {
            _state.update { it.copy(error = null) }
            runCatching {
                controller.delayTest {
                    _state.update { s ->
                        s.copy(
                            nodes = controller.getProxyState().nodes,
                            delayTest = controller.getDelayTestState()
                        )
                    }
                }
            }.onSuccess {
                refresh(bootstrapDone = true)
                if (!auto) {
                    _state.update { it.copy(info = "节点测速完成") }
                }
            }.onFailure { e ->
                refresh(bootstrapDone = true)
                _state.update { it.copy(error = e.message ?: "测速失败") }
            }
        }
    }

    fun setProxyMode(mode: String) {
        viewModelScope.launch {
            runCatching { controller.setProxyMode(mode) }
                .onSuccess {
                    refresh(bootstrapDone = true)
                    _state.update {
                        it.copy(
                            proxyMode = controller.getProxyMode(),
                            switchHint = when (mode) {
                                "direct" -> "已切换为直连模式，流量不经过代理"
                                else -> "代理模式已切换，若已连接建议重新连接"
                            }
                        )
                    }
                }
                .onFailure { e -> _state.update { it.copy(error = e.message) } }
        }
    }

    fun clearSwitchHint() {
        _state.update { it.copy(switchHint = null) }
    }

    fun buyTraffic() {
        onSubscribeAlertBuyTraffic()
    }

    fun refreshAccount() {
        viewModelScope.launch {
            _state.update { it.copy(accountRefreshing = true, error = null) }
            runCatching { controller.syncSubscribeIfLoggedIn(force = true) }
                .onSuccess {
                    refresh(bootstrapDone = true)
                    loadUserBalanceIntoState()
                    val count = controller.getProxyState().nodes.size
                    _state.update {
                        it.copy(info = if (count > 0) "已刷新，$count 个节点" else "已刷新账号，但未获取到节点")
                    }
                }
                .onFailure { e -> _state.update { it.copy(error = e.message) } }
            _state.update { it.copy(accountRefreshing = false) }
        }
    }

    fun showInfo(message: String) {
        _state.update { it.copy(info = message) }
    }

    fun showPlaceholder(feature: String) {
        _state.update { it.copy(info = "$feature 即将开放") }
    }

    fun clearMessage() {
        _state.update { it.copy(error = null, info = null) }
    }

    fun openShop(tab: ShopTab = ShopTab.Plans) {
        _state.update { it.copy(showShop = true, shop = it.shop.copy(tab = tab, error = null)) }
        loadShopData()
    }

    fun closeShop() {
        _state.update { it.copy(showShop = false, pay = PayUiState()) }
    }

    fun setShopTab(tab: ShopTab) {
        _state.update { it.copy(shop = it.shop.copy(tab = tab)) }
        loadShopData()
    }

    fun reloadShop() = loadShopData()

    private fun isAuthExpiredMessage(message: String?): Boolean {
        val msg = message.orEmpty()
        return msg.contains("未登录") || msg.contains("过期")
    }

    private suspend fun fetchShopPayload(tab: ShopTab): Triple<List<Plan>, Long?, List<Order>> {
        return when (tab) {
            ShopTab.Plans -> {
                val plans = controller.fetchPlans()
                val balance = runCatching { controller.getUserInfo().balance }.getOrNull()
                Triple(plans, balance, emptyList())
            }
            ShopTab.Orders -> {
                val orders = controller.fetchOrders()
                Triple(emptyList(), null, orders)
            }
        }
    }

    private fun loadShopData() {
        viewModelScope.launch {
            if (!_state.value.session.isLoggedIn) {
                _state.update {
                    it.copy(shop = it.shop.copy(loading = false, error = "请先登录"))
                }
                return@launch
            }
            val tab = _state.value.shop.tab
            _state.update { it.copy(shop = it.shop.copy(loading = true, error = null)) }
            val result = runCatching { fetchShopPayload(tab) }
            result.onSuccess { (plans, balance, orders) ->
                _state.update {
                    it.copy(
                        shop = it.shop.copy(
                            loading = false,
                            plans = plans,
                            orders = orders,
                            balance = balance ?: it.shop.balance,
                            error = null
                        )
                    )
                }
            }.onFailure { e ->
                if (isAuthExpiredMessage(e.message)) {
                    runCatching { controller.logout() }
                    refresh(bootstrapDone = true)
                    _state.update {
                        it.copy(
                            shop = ShopUiState(tab = tab),
                            error = "登录已过期，请重新登录"
                        )
                    }
                    return@launch
                }
                _state.update {
                    it.copy(shop = it.shop.copy(loading = false, error = e.message ?: "加载失败"))
                }
            }
        }
    }

    fun openPay(plan: Plan, fixedPeriod: String?) {
        _state.update {
            it.copy(pay = PayUiState(visible = true, plan = plan, fixedPeriod = fixedPeriod))
        }
    }

    fun openRepay(order: Order) {
        _state.update {
            it.copy(pay = PayUiState(visible = true, repayOrder = order))
        }
    }

    fun closePay() {
        _state.update { it.copy(pay = PayUiState()) }
    }

    fun cancelOrder(order: Order) {
        viewModelScope.launch {
            runCatching { controller.cancelOrder(order.tradeNo) }
                .onSuccess {
                    _state.update { it.copy(info = "订单已取消") }
                    loadShopData()
                }
                .onFailure { e -> _state.update { it.copy(error = e.message) } }
        }
    }

    suspend fun verifyCoupon(code: String, planId: Int): Result<String> =
        runCatching { controller.verifyCoupon(code, planId).name.orEmpty() }

    suspend fun createOrder(period: String, planId: Int, coupon: String?): Result<Order> =
        runCatching { controller.createOrder(period, planId, coupon) }

    suspend fun getPaymentMethods() =
        runCatching { controller.getPaymentMethods() }

    suspend fun checkoutOrder(tradeNo: String, method: String) =
        runCatching { controller.checkoutOrder(tradeNo, method) }

    suspend fun checkOrderStatus(tradeNo: String): Int =
        controller.checkOrderStatus(tradeNo)

    suspend fun completePayment(tradeNo: String) {
        controller.completePayment(tradeNo)
        refresh(bootstrapDone = true)
    }

    fun onPaySuccess() {
        controller.clearDismissedSubscribeAlert()
        closePay()
        loadShopData()
        refreshAccount()
        evaluateSubscribeAlert()
    }

    fun openSupport() {
        viewModelScope.launch {
            _state.update { it.copy(showSupport = true, supportLoading = true, supportUrl = null) }
            delay(50)
            val url = controller.getSupportUrl()
            _state.update {
                if (url.isNullOrBlank()) {
                    it.copy(
                        showSupport = false,
                        supportLoading = false,
                        error = "未配置在线客服"
                    )
                } else {
                    it.copy(supportUrl = url, supportLoading = false)
                }
            }
        }
    }

    fun closeSupport() {
        _state.update { it.copy(showSupport = false, supportUrl = null, supportLoading = false) }
    }

    fun openInvite() {
        _state.update { it.copy(showInvite = true, invite = InviteUiState()) }
        loadInviteData()
    }

    fun closeInvite() {
        _state.update { it.copy(showInvite = false, invite = InviteUiState()) }
    }

    fun reloadInvite() = loadInviteData()

    fun generateInviteCode() {
        viewModelScope.launch {
            _state.update { it.copy(invite = it.invite.copy(actionLoading = true, error = null)) }
            runCatching { controller.generateInviteCode() }
                .onSuccess {
                    loadInviteData()
                    _state.update { it.copy(info = "邀请码已生成") }
                }
                .onFailure { e ->
                    _state.update { it.copy(invite = it.invite.copy(actionLoading = false, error = e.message)) }
                }
        }
    }

    private fun loadInviteData() {
        viewModelScope.launch {
            _state.update { it.copy(invite = it.invite.copy(loading = true, error = null)) }
            runCatching {
                val invite = controller.fetchInviteCodes()
                val comm = controller.getUserCommConfig()
                val balance = runCatching { controller.getUserInfo().balance }.getOrNull()
                Triple(invite, comm, balance)
            }.onSuccess { (invite, comm, balance) ->
                _state.update {
                    it.copy(
                        inviteLinkBase = controller.getInviteLinkBase(),
                        invite = it.invite.copy(
                            loading = false,
                            actionLoading = false,
                            data = invite,
                            commConfig = comm,
                            balance = balance
                        )
                    )
                }
            }.onFailure { e ->
                _state.update {
                    it.copy(invite = it.invite.copy(loading = false, actionLoading = false, error = e.message))
                }
            }
        }
    }

    fun openNoticeManual() {
        viewModelScope.launch {
            if (!controller.isNoticeEnabled()) {
                _state.update { it.copy(info = "公告功能未开启") }
                return@launch
            }
            runCatching { controller.getLatestNotice() }
                .onSuccess { notice ->
                    if (notice != null) {
                        _state.update { it.copy(popupNotice = notice) }
                    } else {
                        _state.update { it.copy(info = "暂无公告") }
                    }
                }
                .onFailure { e -> _state.update { it.copy(error = e.message) } }
        }
    }

    fun closeNotice() {
        _state.update { it.copy(popupNotice = null) }
    }

    private fun tryShowPopupNotice() {
        viewModelScope.launch {
            runCatching { controller.getPopupNotice(force = false) }
                .onSuccess { notice ->
                    if (notice != null) {
                        _state.update { it.copy(popupNotice = notice) }
                    }
                }
        }
    }
}
