package com.proxy.desktop.vpn

import android.content.Context
import com.proxy.desktop.core.ActionMethod
import com.proxy.desktop.core.CoreBridge
import com.proxy.desktop.data.store.AppStore
import com.proxy.desktop.util.AppLog
import java.io.File
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** 对齐 Desktop/src/main/controllers/vpn-controller.ts */
class VpnController(
    context: Context,
    private val store: AppStore
) {
    private val appContext = context.applicationContext
    private val homeDir = File(appContext.filesDir, "clash").apply { mkdirs() }
    private val configFile = File(homeDir, "config.yaml")
    private val core = CoreBridge { payload ->
        AppLog.d("Core→", payload.take(120))
        ClashServiceBridge.invokeAction(payload).also { rsp ->
            AppLog.d("Core←", rsp?.take(120) ?: "null")
        }
    }

    private var coreReady = false
    private var configLoaded = false
    private var running = false
    private var message = "未初始化"

    fun getStatus() = com.proxy.desktop.data.models.VpnStatus(coreReady, running, message)

    fun invalidateConfig() {
        configLoaded = false
    }

    suspend fun initCore() = withContext(Dispatchers.IO) {
        if (coreReady) return@withContext
        message = "正在启动 Core…"
        AppLog.d("initCore", "home=${homeDir.absolutePath}")
        GeoAssets.ensure(appContext, homeDir)
        ClashServiceBridge.bind()
        val initPayload = mapOf("home-dir" to homeDir.absolutePath, "version" to 1)
        core.invokeString(ActionMethod.INIT_CLASH, initPayload)
        coreReady = true
        message = "Core 已就绪"
        AppLog.d("initCore", "done")
    }

    suspend fun ensureConfigLoaded(selectedMap: Map<String, String>) = withContext(Dispatchers.IO) {
        if (!coreReady) initCore()
        if (configLoaded) return@withContext

        val subscribeFile = File(homeDir, "profiles/default.yaml")
        if (!configFile.exists() && subscribeFile.exists()) {
            configFile.writeText(ConfigPatcher.patchRuntimeConfig(subscribeFile.readText()))
        }
        if (!configFile.exists()) {
            throw IllegalStateException("订阅配置未就绪，请先刷新账号")
        }

        AppLog.d("setupConfig", selectedMap.toString())
        val setupPayload = mapOf(
            "selected-map" to selectedMap,
            "test-url" to TEST_URL
        )
        val err = core.invokeString(ActionMethod.SETUP_CONFIG, setupPayload)?.trim().orEmpty()
        if (err.isNotEmpty()) throw IllegalStateException("配置失败: $err")
        configLoaded = true
        AppLog.d("setupConfig", "ok")
    }

    suspend fun connect(selectedMap: Map<String, String>) = withContext(Dispatchers.IO) {
        configLoaded = false
        ensureConfigLoaded(selectedMap)
        message = "正在连接…"

        AppLog.d("startListener", "begin")
        val started = core.invokeString(ActionMethod.START_LISTENER)?.trim().orEmpty()
        if (started.equals("false", ignoreCase = true)) {
            throw IllegalStateException("启动监听失败")
        }
        AppLog.d("startListener", "ok: $started")

        val yaml = configFile.takeIf { it.exists() }?.readText().orEmpty()
        val port = ConfigPatcher.readMixedPort(yaml)
        val runTime = ClashServiceBridge.startVpn(VpnDefaults.build(port))
        running = runTime > 0L || ClashServiceBridge.getRunTime() > 0L
        message = if (running) {
            selectedMap.values.firstOrNull()?.let { "已连接 · $it" } ?: "已连接"
        } else {
            "VPN 启动失败，请检查 VPN 权限或通知权限"
        }
        AppLog.d("connect", "running=$running runTime=$runTime")
        if (!running) throw IllegalStateException(message)
    }

    suspend fun disconnect() = withContext(Dispatchers.IO) {
        message = "正在断开…"
        AppLog.d("disconnect", "begin")
        core.invokeString(ActionMethod.STOP_LISTENER)
        ClashServiceBridge.stopVpn()
        running = false
        message = "已断开"
    }

    suspend fun syncRunningState() = withContext(Dispatchers.IO) {
        if (!coreReady) return@withContext
        val rt = runCatching { ClashServiceBridge.getRunTime() }.getOrDefault(0L)
        running = rt > 0L
        if (!running && message.startsWith("已连接")) {
            message = "未连接"
        }
    }

    suspend fun changeProxy(group: String, node: String) {
        core.invokeString(
            ActionMethod.CHANGE_PROXY,
            mapOf("group-name" to group, "proxy-name" to node)
        )
        store.selectedGroup = group
        store.selectedNode = node
    }

    suspend fun testNodesDelays(
        names: List<String>,
        onNodeDone: suspend (String, Int) -> Unit
    ) {
        DelayService.testNodesInBatches(core, names, onNodeDone = onNodeDone)
    }

    /** 当前会话实时速率（字节/秒），对齐 Desktop vpn-controller.getTraffic */
    suspend fun getTraffic(): com.proxy.desktop.data.models.TrafficSnapshot =
        withContext(Dispatchers.IO) {
            if (!running) return@withContext com.proxy.desktop.data.models.TrafficSnapshot()
            runCatching {
                val raw = core.invokeString(ActionMethod.GET_TRAFFIC, false)?.trim().orEmpty()
                if (raw.isEmpty()) return@runCatching com.proxy.desktop.data.models.TrafficSnapshot()
                val json = org.json.JSONObject(raw)
                com.proxy.desktop.data.models.TrafficSnapshot(
                    up = json.optLong("up"),
                    down = json.optLong("down")
                )
            }.getOrElse { com.proxy.desktop.data.models.TrafficSnapshot() }
        }

    fun writeSubscribeYaml(yaml: String) {
        val profiles = File(homeDir, "profiles").apply { mkdirs() }
        val patched = ConfigPatcher.patchRuntimeConfig(yaml)
        File(profiles, "default.yaml").writeText(patched)
        configFile.writeText(patched)
        invalidateConfig()
    }

    companion object {
        private const val TEST_URL = "https://www.gstatic.com/generate_204"
    }
}
