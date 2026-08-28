package com.proxy.desktop.domain

import android.content.Context
import com.proxy.desktop.data.api.PanelApi
import com.proxy.desktop.data.api.NetworkErrors
import com.proxy.desktop.data.api.normalizeApiUrl
import com.proxy.desktop.data.config.ConfigService
import com.proxy.desktop.data.models.AppConfig
import com.proxy.desktop.data.models.BootstrapStatus
import com.proxy.desktop.data.models.CheckoutResult
import com.proxy.desktop.data.models.CouponResult
import com.proxy.desktop.data.models.DelayTestState
import com.proxy.desktop.data.models.GuestConfig
import com.proxy.desktop.data.models.InviteData
import com.proxy.desktop.data.models.Order
import com.proxy.desktop.data.models.PaymentMethod
import com.proxy.desktop.data.models.PanelSession
import com.proxy.desktop.data.models.Plan
import com.proxy.desktop.data.models.ProxyNode
import com.proxy.desktop.data.models.ProxyState
import com.proxy.desktop.data.models.UserCommConfig
import com.proxy.desktop.data.models.UserInfo
import com.proxy.desktop.data.models.UserNotice
import com.proxy.desktop.util.buildSupportUrl
import com.proxy.desktop.util.resolveInviteLinkBase
import com.proxy.desktop.data.preferences.UserPreferences
import com.proxy.desktop.data.store.AppStore
import com.proxy.desktop.data.subscribe.SubscribeService
import com.proxy.desktop.util.ApiHostUtils
import com.proxy.desktop.util.AppLog
import com.proxy.desktop.vpn.VpnController
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** 对齐 Desktop/src/main/controllers/panel-controller.ts */
class PanelController(context: Context) {
    companion object {
        private const val POPUP_NOTICE_TAG = "弹窗"
        private const val POPUP_COOLDOWN_MS = 24 * 60 * 60 * 1000L
    }

    private val appContext = context.applicationContext
    private val store = AppStore(appContext)
    private val configService = ConfigService(appContext)
    private val subscribeService = SubscribeService(File(appContext.filesDir, "clash/profiles"))
    private val vpnController = VpnController(appContext, store)

    private var api: PanelApi? = null
    private var session = PanelSession()
    private var nodes: List<ProxyNode> = emptyList()
    private var selectedNode: String = ""
    private var activeGroup: String = ""
    private var runtimeDelays: MutableMap<String, Int>? = null
    private var delayTestState: DelayTestState? = null
    private var guestConfig: GuestConfig? = null

    val vpn get() = vpnController

    fun getGuestConfig(): GuestConfig? = guestConfig

    fun getDelayTestState(): DelayTestState? = delayTestState

    fun getSession(): PanelSession = session

    fun getLoginFormEmail(): String = store.email

    fun getRememberLogin(): Boolean = store.rememberLogin

    fun getProxyState(): ProxyState = ProxyState(
        nodes = mergeNodeDelays(nodes),
        selectedNode = selectedNode.ifBlank { store.selectedNode },
        activeGroup = activeGroup.ifBlank { store.selectedGroup },
        source = if (nodes.isNotEmpty()) "yaml" else "none"
    )

    private fun getStoredDelays(): Map<String, Int> = runtimeDelays ?: store.getNodeDelays()

    private fun mergeNodeDelays(list: List<ProxyNode>): List<ProxyNode> {
        val stored = getStoredDelays()
        fun sortKey(d: Int?) = when {
            d == null -> 99999
            d < 0 -> 99998
            else -> d
        }
        return list
            .map { n -> n.copy(delay = stored[n.name] ?: n.delay) }
            .sortedBy { sortKey(it.delay) }
    }

    private fun saveNodeDelay(name: String, delay: Int) {
        val delays = getStoredDelays().toMutableMap()
        delays[name] = delay
        if (runtimeDelays != null) {
            runtimeDelays = delays
        }
        store.setNodeDelays(delays)
    }

    fun getBootstrapStatus(): BootstrapStatus = BootstrapStatus(
        configLoaded = configService.apiBaseUrl != null,
        error = session.error ?: configService.lastError,
        apiBaseUrl = configService.apiBaseUrl ?: session.apiBaseUrl
    )

    suspend fun init() = withContext(Dispatchers.IO) {
        val fastReady = configService.restoreFromCache()
        if (fastReady) {
            applyLoadedConfig(configService.appConfig, fromCache = true)
        } else {
            store.apiBaseUrl.takeIf { it.isNotBlank() }?.let { url ->
                bindApi(url, configService.appConfig?.panelType ?: "v2board", manual = true)
                session = session.copy(apiBaseUrl = url)
            }
        }

        restoreSession(skipSubscribe = true)
        store.loadSubscribeSnapshot()?.let { cached ->
            session = session.copy(subscribe = cached)
        }
        applyCachedSubscribeYaml()
        if (session.isLoggedIn) {
            runCatching { refreshSubscribe(strict = false, forceDownload = false) }
        }
    }

    /** 后台刷新远程配置，不阻塞登录页首屏 */
    suspend fun refreshRemoteConfig() = withContext(Dispatchers.IO) {
        try {
            val cfg = configService.load(refreshRemote = true)
            applyLoadedConfig(cfg, fromCache = false)
        } catch (e: Exception) {
            AppLog.e("configRefresh", e)
            if (session.apiBaseUrl.isNullOrBlank()) {
                session = session.copy(error = e.message)
                store.apiBaseUrl.takeIf { it.isNotBlank() }?.let { bindApi(it, "v2board", manual = true) }
            }
        }
    }

    private fun applyLoadedConfig(cfg: AppConfig?, fromCache: Boolean) {
        val base = configService.apiBaseUrl
        if (base.isNullOrBlank()) return
        bindApi(base, cfg?.panelType ?: "v2board")
        session = session.copy(
            brandName = cfg?.authentication,
            apiBaseUrl = base,
            error = null
        )
        if (fromCache) {
            AppLog.d("config", "使用缓存配置启动，后台将刷新远程配置")
        }
    }

    /** 登录后后台同步：先展示本地缓存，仅在过期或 URL 变化时再下载 */
    suspend fun syncSubscribeIfLoggedIn(force: Boolean = false) = withContext(Dispatchers.IO) {
        if (!session.isLoggedIn || api == null) return@withContext
        refreshSubscribe(strict = false, forceDownload = force)
    }

    /** 轻量同步账户/订阅状态；套餐恢复可用时拉完整 YAML（对齐 Electron syncAccount） */
    suspend fun syncAccount() = withContext(Dispatchers.IO) {
        if (!session.isLoggedIn || api == null) return@withContext
        val prev = session.subscribe
        val wasBlocked = prev != null && (
            com.proxy.desktop.util.isSubscribeExpired(prev) ||
                com.proxy.desktop.util.isTrafficExhausted(prev)
            )
        runCatching {
            fetchSubscribeInfo()
            val sub = session.subscribe
            val recovered = wasBlocked && sub != null &&
                !com.proxy.desktop.util.isSubscribeExpired(sub) &&
                !com.proxy.desktop.util.isTrafficExhausted(sub)
            if (recovered) {
                refreshSubscribe(strict = false, forceDownload = true)
            }
        }
    }

    fun getDismissedSubscribeAlertKey(): String? =
        store.dismissedSubscribeAlertKey.takeIf { it.isNotBlank() }

    fun dismissSubscribeAlert(key: String) {
        store.dismissedSubscribeAlertKey = key
    }

    fun clearDismissedSubscribeAlert() {
        store.dismissedSubscribeAlertKey = ""
    }

    fun loadUserPreferences(): UserPreferences = store.loadUserPreferences()

    fun saveUserPreferences(preferences: UserPreferences) {
        store.saveUserPreferences(preferences)
    }

    private suspend fun restoreSession(skipSubscribe: Boolean = false) {
        if (!store.rememberLogin) return
        if (store.authData.isBlank() || api == null) return
        applyStoredAuthToApi()
        session = session.copy(
            isLoggedIn = true,
            authData = store.authData,
            email = store.email.ifBlank { null }
        )
        if (!skipSubscribe) {
            runCatching { refreshSubscribe() }
        }
    }

    private fun bindApi(baseUrl: String, panelType: String, manual: Boolean = false) {
        val url = normalizeApiUrl(baseUrl, configService.appConfig?.apiPrefix)
        if (manual) store.apiBaseUrl = url
        api = PanelApi(url, panelType)
        applyStoredAuthToApi()
        session = session.copy(apiBaseUrl = url)
    }

    /** bindApi 会新建 PanelApi，必须把本地 auth 重新写入请求头 */
    private fun applyStoredAuthToApi() {
        val auth = store.authData.takeIf { it.isNotBlank() }
            ?: session.authData?.takeIf { it.isNotBlank() }
            ?: return
        api?.setAuthData(auth)
        if (!session.isLoggedIn) {
            session = session.copy(
                isLoggedIn = true,
                authData = auth,
                email = store.email.ifBlank { null }
            )
        }
    }

    private fun ensureAuthenticatedApi(): PanelApi {
        applyStoredAuthToApi()
        return ensureApi()
    }

    suspend fun login(
        email: String,
        password: String,
        apiBaseUrl: String? = null,
        rememberLogin: Boolean = true
    ): PanelSession =
        withContext(Dispatchers.IO) {
            store.rememberLogin = rememberLogin
            val manual = apiBaseUrl?.trim().orEmpty()
            val panelType = configService.appConfig?.panelType ?: "v2board"
            val candidates = buildLoginApiCandidates(manual)
            if (candidates.isEmpty()) {
                throw IllegalStateException("面板 API 未就绪，请在下方填写 API 地址")
            }

            var lastError: Exception? = null
            for (url in candidates) {
                try {
                    bindApi(url, panelType, manual = manual.isNotEmpty())
                    val panelApi = api ?: continue
                    val result = panelApi.login(email, password)
                    store.authData = result.authData
                    store.token = result.token
                    store.rememberLogin = rememberLogin
                    if (rememberLogin) {
                        store.email = email
                    } else {
                        store.email = ""
                    }
                    session = session.copy(
                        isLoggedIn = true,
                        authData = result.authData,
                        email = email,
                        apiBaseUrl = url,
                        error = null
                    )
                    fetchSubscribeInfo()
                    applyCachedSubscribeYaml()
                    refreshSubscribe(strict = nodes.isEmpty(), forceDownload = nodes.isEmpty())
                    return@withContext session
                } catch (e: Exception) {
                    val wrapped = if (e is IllegalStateException && e.cause == null) {
                        e
                    } else {
                        IllegalStateException(NetworkErrors.toUserMessage(e), e)
                    }
                    lastError = wrapped
                    if (manual.isNotEmpty()) throw wrapped
                    // 面板返回的业务错误（密码错误等）不重试其他 host
                    if (wrapped is IllegalStateException && wrapped.cause == null) throw wrapped
                    val retryable = NetworkErrors.isRetryableNetworkError(wrapped) ||
                        (wrapped.cause?.let { NetworkErrors.isRetryableNetworkError(it) } == true)
                    if (!retryable) throw wrapped
                }
            }
            throw lastError ?: IllegalStateException("无法连接任何面板 API，请手动填写可用地址")
        }

    suspend fun fetchGuestConfig(apiBaseUrl: String? = null): GuestConfig = withContext(Dispatchers.IO) {
        ensureApiBound(apiBaseUrl)
        val config = runCatching { ensureApi().getGuestConfig() }
            .getOrElse { GuestConfig() }
        guestConfig = config
        config
    }

    suspend fun sendEmailVerify(email: String, isForgetPassword: Boolean = false) =
        withContext(Dispatchers.IO) {
            ensureApiBound(null)
            ensureApi().sendEmailVerify(email, isForgetPassword)
        }

    suspend fun register(
        email: String,
        password: String,
        inviteCode: String? = null,
        emailCode: String? = null,
        apiBaseUrl: String? = null
    ): PanelSession = withContext(Dispatchers.IO) {
        val manual = apiBaseUrl?.trim().orEmpty()
        val panelType = configService.appConfig?.panelType ?: "v2board"
        val candidates = buildLoginApiCandidates(manual)
        if (candidates.isEmpty()) {
            throw IllegalStateException("面板 API 未就绪，请在下方填写 API 地址")
        }

        var lastError: Exception? = null
        for (url in candidates) {
            try {
                bindApi(url, panelType, manual = manual.isNotEmpty())
                val panelApi = api ?: continue
                val result = panelApi.register(email, password, inviteCode, emailCode)
                store.authData = result.authData
                store.token = result.token
                store.email = email
                store.rememberLogin = true
                session = session.copy(
                    isLoggedIn = true,
                    authData = result.authData,
                    email = email,
                    apiBaseUrl = url,
                    error = null
                )
                refreshSubscribe(strict = false)
                return@withContext session
            } catch (e: Exception) {
                val wrapped = if (e is IllegalStateException && e.cause == null) {
                    e
                } else {
                    IllegalStateException(NetworkErrors.toUserMessage(e), e)
                }
                lastError = wrapped
                if (manual.isNotEmpty()) throw wrapped
                if (wrapped is IllegalStateException && wrapped.cause == null) throw wrapped
                val retryable = NetworkErrors.isRetryableNetworkError(wrapped) ||
                    (wrapped.cause?.let { NetworkErrors.isRetryableNetworkError(it) } == true)
                if (!retryable) throw wrapped
            }
        }
        throw lastError ?: IllegalStateException("无法连接任何面板 API，请手动填写可用地址")
    }

    private suspend fun ensureApiBound(apiBaseUrl: String?) {
        if (api != null && apiBaseUrl.isNullOrBlank()) return
        val manual = apiBaseUrl?.trim().orEmpty()
        val panelType = configService.appConfig?.panelType ?: "v2board"
        val candidates = buildLoginApiCandidates(manual)
        if (candidates.isEmpty()) throw IllegalStateException("面板 API 未就绪")
        bindApi(candidates.first(), panelType, manual = manual.isNotEmpty())
    }

    private fun buildLoginApiCandidates(manual: String): List<String> {
        if (manual.isNotEmpty()) return listOf(normalizeApiUrl(manual))
        val fromConfig = configService.effectiveHosts
            .ifEmpty { configService.appConfig?.hosts.orEmpty() }
            .let { ApiHostUtils.normalizeAndDedupeApiHosts(it) }
            .map { normalizeApiUrl(it) }
        val current = session.apiBaseUrl?.let { normalizeApiUrl(it) }
        return buildList {
            if (current != null) add(current)
            addAll(fromConfig.filter { it != current })
        }.distinct()
    }

    suspend fun logout(): PanelSession = withContext(Dispatchers.IO) {
        if (vpnController.getStatus().running) vpnController.disconnect()
        store.clearAuth()
        api?.setAuthData(null)
        nodes = emptyList()
        selectedNode = ""
        session = PanelSession(
            brandName = session.brandName,
            apiBaseUrl = session.apiBaseUrl
        )
        session
    }

    suspend fun refreshSubscribe(
        importYaml: Boolean = true,
        strict: Boolean = true,
        forceDownload: Boolean = false
    ) = withContext(Dispatchers.IO) {
        val panelApi = api ?: throw IllegalStateException("面板 API 未初始化")
        if (!session.isLoggedIn) throw IllegalStateException("未登录")

        fetchSubscribeInfo()
        val url = session.subscribe?.subscribeUrl?.trim().orEmpty()
        if (url.isEmpty()) {
            if (strict) throw IllegalStateException("账号无订阅链接，请检查套餐是否有效")
            return@withContext
        }
        if (!importYaml) return@withContext

        val cacheFresh = !forceDownload && subscribeService.isCacheFresh(
            url = url,
            boundUrl = store.boundSubscribeUrl,
            cachedAt = store.subscribeCachedAt
        )
        if (cacheFresh) {
            applyCachedSubscribeYaml()
            if (nodes.isEmpty() && strict) {
                throw IllegalStateException("订阅已下载但未解析到节点，请稍后重试或联系管理员")
            }
            return@withContext
        }

        applyCachedSubscribeYaml()

        val yamlResult = runCatching { subscribeService.downloadSubscribe(url) }
        if (yamlResult.isFailure) {
            if (nodes.isNotEmpty()) return@withContext
            if (strict) throw yamlResult.exceptionOrNull()!!
            return@withContext
        }

        val yaml = yamlResult.getOrThrow()
        store.boundSubscribeUrl = subscribeService.normalizeSubscribeEndpoint(url)
        store.subscribeCachedAt = subscribeService.touchCachedAt()
        vpnController.writeSubscribeYaml(yaml)
        loadNodesFromYaml(yaml)
        if (nodes.isEmpty() && strict) {
            throw IllegalStateException("订阅已下载但未解析到节点，请稍后重试或联系管理员")
        }
    }

    private suspend fun fetchSubscribeInfo() {
        val panelApi = api ?: return
        val subscribe = panelApi.getSubscribe()
        session = session.copy(subscribe = subscribe)
        store.saveSubscribeSnapshot(subscribe)
    }

    private fun applyCachedSubscribeYaml(): Boolean {
        val yaml = subscribeService.readCachedYaml() ?: return false
        loadNodesFromYaml(yaml)
        if (nodes.isNotEmpty()) {
            runCatching { vpnController.writeSubscribeYaml(yaml) }
            val url = session.subscribe?.subscribeUrl?.trim().orEmpty()
            if (url.isNotEmpty() && store.subscribeCachedAt <= 0L) {
                store.boundSubscribeUrl = subscribeService.normalizeSubscribeEndpoint(url)
                store.subscribeCachedAt = subscribeService.profileFile.lastModified()
            }
        }
        return nodes.isNotEmpty()
    }

    private fun loadNodesFromYaml(yaml: String) {
        nodes = mergeNodeDelays(subscribeService.parseNodesFromYaml(yaml))
        val group = com.proxy.desktop.data.subscribe.SubscribeYamlParser.pickPrimaryGroup(yaml)
        if (!group.isNullOrBlank()) {
            activeGroup = group
            store.selectedGroup = group
        }
        if (selectedNode.isBlank()) {
            selectedNode = store.selectedNode.ifBlank { nodes.firstOrNull()?.name.orEmpty() }
        }
    }

    fun getProxyMode(): String = store.proxyMode.ifBlank { "rule" }

    suspend fun setProxyMode(mode: String) = withContext(Dispatchers.IO) {
        val normalized = when (mode) {
            "global" -> "global"
            "direct" -> "direct"
            else -> "rule"
        }
        if (store.proxyMode == normalized) return@withContext
        store.proxyMode = normalized
        when (normalized) {
            "direct" -> if (vpnController.getStatus().running) disconnectVpn()
            else -> if (vpnController.getStatus().running) runCatching { connectVpn() }
        }
    }

    private fun buildSelectedMap(): Map<String, String> {
        val node = selectedNode.ifBlank { store.selectedNode }.ifBlank { nodes.firstOrNull()?.name.orEmpty() }
        if (node.isBlank()) return emptyMap()

        if (store.proxyMode == "global") {
            val global = activeGroup.takeIf { it.equals("GLOBAL", true) } ?: "GLOBAL"
            return mapOf(global to node)
        }

        val group = activeGroup.ifBlank { store.selectedGroup }
        if (group.isNotBlank()) return mapOf(group to node)
        return emptyMap()
    }

    suspend fun selectNode(name: String) = withContext(Dispatchers.IO) {
        selectedNode = name
        store.selectedNode = name
        val group = activeGroup.ifBlank { store.selectedGroup }
        if (group.isNotBlank() && vpnController.getStatus().coreReady) {
            runCatching { vpnController.changeProxy(group, name) }
        }
    }

    suspend fun connectVpn() = withContext(Dispatchers.IO) {
        if (store.proxyMode == "direct") {
            throw IllegalStateException("直连模式下无需连接代理")
        }
        val node = selectedNode.ifBlank { store.selectedNode }.ifBlank { nodes.firstOrNull()?.name.orEmpty() }
        if (node.isBlank()) throw IllegalStateException("请先选择节点")
        selectedNode = node
        store.selectedNode = node

        val map = buildSelectedMap()
        if (map.isEmpty()) throw IllegalStateException("无法确定代理组，请刷新订阅后重试")
        vpnController.connect(map)
    }

    suspend fun disconnectVpn() = withContext(Dispatchers.IO) {
        vpnController.disconnect()
    }

    suspend fun toggleVpn() = withContext(Dispatchers.IO) {
        if (vpnController.getStatus().running) disconnectVpn() else connectVpn()
    }

    fun hasOnlineSupport(): Boolean = configService.appConfig?.hasOnlineSupport == true

    fun isNoticeEnabled(): Boolean = configService.appConfig?.noticeEnabled == true

    fun getInviteLinkBase(): String {
        val cfg = configService.appConfig
        return resolveInviteLinkBase(cfg?.inviteLink, cfg?.hostSource, session.apiBaseUrl)
    }

    fun getSupportUrl(): String? {
        val cfg = configService.appConfig ?: return null
        if (!cfg.hasOnlineSupport) return null
        return buildSupportUrl(
            chatType = cfg.chatType,
            chatLink = cfg.chatLink,
            hostSource = cfg.hostSource,
            authData = session.authData?.takeIf { session.isLoggedIn },
            token = store.token.takeIf { session.isLoggedIn && it.isNotBlank() }
        )
    }

    private fun ensureApi(): PanelApi =
        api ?: throw IllegalStateException("面板 API 未初始化")

    suspend fun fetchPlans(): List<Plan> = withContext(Dispatchers.IO) {
        ensureAuthenticatedApi().fetchPlans()
    }

    suspend fun fetchOrders(): List<Order> = withContext(Dispatchers.IO) {
        ensureAuthenticatedApi().fetchOrders()
    }

    suspend fun getUserInfo(): UserInfo = withContext(Dispatchers.IO) {
        ensureAuthenticatedApi().getUserInfo()
    }

    suspend fun verifyCoupon(code: String, planId: Int): CouponResult = withContext(Dispatchers.IO) {
        ensureApi().verifyCoupon(code, planId)
    }

    suspend fun createOrder(period: String, planId: Int, couponCode: String? = null): Order =
        withContext(Dispatchers.IO) {
            val panelApi = ensureApi()
            val tradeNo = panelApi.saveOrder(period, planId, couponCode)
            panelApi.getOrderDetail(tradeNo)
        }

    suspend fun getPaymentMethods(): List<PaymentMethod> = withContext(Dispatchers.IO) {
        ensureApi().getPaymentMethods()
    }

    suspend fun checkoutOrder(tradeNo: String, method: String): CheckoutResult =
        withContext(Dispatchers.IO) {
            ensureApi().checkoutOrder(tradeNo, method)
        }

    suspend fun checkOrderStatus(tradeNo: String): Int = withContext(Dispatchers.IO) {
        ensureApi().checkOrderStatus(tradeNo)
    }

    suspend fun cancelOrder(tradeNo: String) = withContext(Dispatchers.IO) {
        ensureApi().cancelOrder(tradeNo)
    }

    suspend fun completePayment(tradeNo: String): PanelSession = withContext(Dispatchers.IO) {
        val status = checkOrderStatus(tradeNo)
        if (status == 3 || status == 4) {
            refreshSubscribe(forceDownload = true, strict = false)
        }
        session
    }

    suspend fun fetchNotices(): List<UserNotice> = withContext(Dispatchers.IO) {
        if (!session.isLoggedIn) return@withContext emptyList()
        runCatching { ensureApi().getNotices() }.getOrDefault(emptyList())
    }

    suspend fun getLatestNotice(): UserNotice? = withContext(Dispatchers.IO) {
        fetchNotices().maxByOrNull { it.updatedAt }
    }

    suspend fun getPopupNotice(force: Boolean = false): UserNotice? = withContext(Dispatchers.IO) {
        if (!session.isLoggedIn || !isNoticeEnabled()) return@withContext null
        val notice = pickPopupNotice(fetchNotices()) ?: return@withContext null
        val last = store.getPopupNoticeTime(notice.id)
        val now = System.currentTimeMillis()
        if (!force && last > 0 && now - last < POPUP_COOLDOWN_MS) return@withContext null
        store.setPopupNoticeTime(notice.id, now)
        notice
    }

    private fun pickPopupNotice(notices: List<UserNotice>): UserNotice? =
        notices.filter { it.show == 1 && it.tags.contains(POPUP_NOTICE_TAG) }
            .maxWithOrNull(compareBy<UserNotice> { it.updatedAt }.thenBy { it.id })

    suspend fun fetchInviteCodes(): InviteData = withContext(Dispatchers.IO) {
        ensureApi().fetchInviteCodes()
    }

    suspend fun generateInviteCode() = withContext(Dispatchers.IO) {
        ensureApi().generateInviteCode()
    }

    suspend fun getUserCommConfig(): UserCommConfig = withContext(Dispatchers.IO) {
        ensureApi().getUserCommConfig()
    }

    suspend fun delayTest(onProgress: () -> Unit = {}) = withContext(Dispatchers.IO) {
        if (!session.isLoggedIn) throw IllegalStateException("请先登录后再测速")
        val names = nodes.map { it.name }.filter { it.isNotBlank() }
        if (names.isEmpty()) throw IllegalStateException("没有可测速的节点")

        var map = buildSelectedMap()
        if (map.isEmpty()) {
            val node = selectedNode.ifBlank { store.selectedNode }.ifBlank { nodes.firstOrNull()?.name.orEmpty() }
            val group = activeGroup.ifBlank { store.selectedGroup }
            if (node.isNotBlank() && group.isNotBlank()) map = mapOf(group to node)
        }
        vpnController.ensureConfigLoaded(map)

        runtimeDelays = store.getNodeDelays().toMutableMap()
        names.forEach { runtimeDelays?.remove(it) }

        delayTestState = DelayTestState(
            running = true,
            done = 0,
            total = names.size,
            testingNodes = names.toSet()
        )
        onProgress()

        vpnController.testNodesDelays(names) { name, delay ->
            saveNodeDelay(name, delay)
            delayTestState = delayTestState?.copy(
                done = (delayTestState?.done ?: 0) + 1,
                testingNodes = delayTestState?.testingNodes?.minus(name) ?: emptySet()
            )
            nodes = mergeNodeDelays(nodes.map { if (it.name == name) it.copy(delay = delay) else it })
            onProgress()
        }

        delayTestState = null
        runtimeDelays = null
        nodes = mergeNodeDelays(nodes)
        onProgress()
    }
}
