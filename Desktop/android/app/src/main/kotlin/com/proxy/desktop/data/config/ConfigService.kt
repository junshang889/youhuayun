package com.proxy.desktop.data.config



import android.content.Context

import com.google.gson.Gson

import com.proxy.desktop.data.api.HttpClientFactory

import com.proxy.desktop.data.api.normalizeApiUrl

import com.proxy.desktop.data.models.AppConfig

import com.proxy.desktop.util.ApiHostUtils

import com.proxy.desktop.util.AppLog

import kotlinx.coroutines.CompletableDeferred

import kotlinx.coroutines.Dispatchers

import kotlinx.coroutines.coroutineScope

import kotlinx.coroutines.delay

import kotlinx.coroutines.launch

import kotlinx.coroutines.withContext

import kotlinx.coroutines.withTimeout

import kotlinx.coroutines.withTimeoutOrNull

import okhttp3.OkHttpClient

import org.json.JSONArray

import org.json.JSONObject

import java.io.BufferedReader

import java.io.File

import java.util.concurrent.ConcurrentLinkedQueue



/** 对齐 Desktop/src/main/services/config-service.ts */

class ConfigService(private val context: Context) {

    private val client: OkHttpClient = HttpClientFactory.create()

    private val fastClient: OkHttpClient = HttpClientFactory.createFast()

    private val pingClient: OkHttpClient = HttpClientFactory.createPing()

    private val dnsTxtService = DnsTxtService()

    private val gson = Gson()

    private val cacheFile: File = File(context.filesDir, CACHE_FILE_NAME)



    var appConfig: AppConfig? = null

        private set

    var apiBaseUrl: String? = null

        private set

    var effectiveHosts: List<String> = emptyList()

        private set

    var lastError: String? = null

        private set



    /** 从本地缓存快速恢复，供启动首屏立即展示品牌名与 API 地址 */

    fun restoreFromCache(): Boolean {

        val cache = readCacheFile() ?: return false

        if (cache.apiBaseUrl.isBlank()) return false



        appConfig = cache.config

        apiBaseUrl = cache.apiBaseUrl

        effectiveHosts = cache.effectiveHosts.ifEmpty { cache.config.hosts }

        AppLog.d("config", "已恢复本地缓存配置，API: ${cache.apiBaseUrl}")

        return true

    }



    suspend fun load(refreshRemote: Boolean = true): AppConfig = withContext(Dispatchers.IO) {

        lastError = null

        if (!refreshRemote && appConfig != null && !apiBaseUrl.isNullOrBlank()) {

            return@withContext appConfig!!

        }



        val errors = mutableListOf<String>()



        readLocalAppConfig()?.let {

            return@withContext applyConfig(parseAppConfig(it), persistCache = true)

        }



        val bootstrap = readBootstrap()

            ?: throw IllegalStateException("缺少 assets/config/bootstrap.json")



        try {

            val json = fetchRemoteConfigParallel(bootstrap.sources)

            return@withContext applyConfig(parseAppConfig(json), persistCache = true)

        } catch (e: Exception) {

            errors.add(e.message ?: e.toString())

        }



        if (restoreFromCache()) {

            AppLog.d("config", "远程配置失败，回退本地缓存")

            return@withContext appConfig!!

        }



        lastError = errors.joinToString("；").ifBlank { "无法加载配置" }

        throw IllegalStateException(lastError)

    }



    private suspend fun fetchRemoteConfigParallel(sources: List<BootstrapSource>): JSONObject =

        coroutineScope {

            if (sources.isEmpty()) throw IllegalStateException("bootstrap.sources 为空")



            val result = CompletableDeferred<JSONObject>()

            val errors = ConcurrentLinkedQueue<String>()



            val jobs = sources.map { source ->

                launch(Dispatchers.IO) {

                    try {

                        val body = HttpClientFactory.getText(fastClient, source.url)

                        val json = parseRemoteBody(body, source.encryptionKey, source.url)

                        if (!result.isCompleted) {

                            result.complete(json)

                            AppLog.d("config", "远程配置就绪: ${source.url}")

                        }

                    } catch (e: Exception) {

                        errors.add("${source.url}: ${e.message}")

                    }

                }

            }



            try {

                withTimeout(SOURCE_RACE_TIMEOUT_MS) {

                    result.await()

                }

            } catch (e: Exception) {

                val detail = errors.joinToString("；").ifBlank { "所有配置源不可用" }

                throw IllegalStateException(detail, e)

            } finally {

                jobs.forEach { it.cancel() }

            }

        }



    private fun readLocalAppConfig(): JSONObject? {

        return runCatching {

            context.assets.open("config/app-config.json").bufferedReader().use(BufferedReader::readText)

        }.mapCatching {

            JSONObject(it)

        }.getOrNull()

    }



    private fun readBootstrap(): BootstrapFile? {

        return runCatching {

            context.assets.open("config/bootstrap.json").bufferedReader().use(BufferedReader::readText)

        }.mapCatching {

            gson.fromJson(it, BootstrapFile::class.java)

        }.getOrNull()

    }



    private fun readCacheFile(): ConfigCache? {

        if (!cacheFile.exists()) return null

        return runCatching {

            gson.fromJson(cacheFile.readText(), ConfigCache::class.java)

        }.onFailure { e ->

            AppLog.e("configCache", e)

        }.getOrNull()

    }



    private fun saveCache(cfg: AppConfig, apiUrl: String, hosts: List<String>) {

        val cache = ConfigCache(

            cachedAt = System.currentTimeMillis(),

            apiBaseUrl = apiUrl,

            effectiveHosts = hosts,

            config = cfg

        )

        runCatching {

            cacheFile.writeText(gson.toJson(cache))

        }.onFailure { e ->

            AppLog.e("configCache", e)

        }

    }



    private fun parseRemoteBody(body: String, key: String?, sourceUrl: String): JSONObject {

        val trimmed = body.trim()

        if (trimmed.isEmpty()) throw IllegalStateException("远程配置为空")



        val keyTrimmed = key?.trim().orEmpty()

        if (keyTrimmed.isNotEmpty()) {

            if (trimmed.startsWith("{") || trimmed.startsWith("[")) {

                throw IllegalStateException("远程配置为明文 JSON，但 bootstrap 已配置 encryption_key")

            }

            val decrypted = ConfigCrypto.decryptConfigData(trimmed, keyTrimmed)

                ?: throw IllegalStateException("远程配置解密失败，请检查 encryption_key 或 OSS 密文")

            return decrypted

        }



        return JSONObject(trimmed)

    }



    private fun parseAppConfig(json: JSONObject): AppConfig {

        val hosts = parseStringList(json.opt("hosts"))

        val chatType = json.optString("chatType", json.optString("chat_type", "none")).lowercase()

        val chatLink = json.optString("chatLink", json.optString("chat_link", "")).trim()

        return AppConfig(

            authentication = json.optString("Authentication", json.optString("authentication", "Proxy")),

            hosts = hosts,

            apiPrefix = json.optString("api_prefix", json.optString("apiPrefix", "")).trim().ifBlank { null },

            panelType = json.optString("panel_type", "v2board"),

            chatType = chatType,

            chatLink = chatLink,

            hostSource = json.optString("host_source", "").trim(),

            fallbackProxies = parseStringList(json.opt("fallback_proxies") ?: json.opt("fallbackProxies")),

            logoUrl = json.optString("logo", json.optString("logo_url", "")).trim(),

            appDescription = json.optString("description", "").trim(),

            hasOnlineSupport = chatType != "none" && chatLink.isNotEmpty(),

            noticeEnabled = json.optInt("notice", 0) == 1,

            inviteLink = json.optString("InviteLink", json.optString("invite_link", "")).trim(),

            dnsTxtDomains = parseStringList(json.opt("dns_txt_domains") ?: json.opt("dnsTxtDomains"))

        )

    }



    private fun parseStringList(raw: Any?): List<String> {

        if (raw == null) return emptyList()

        val values = when (raw) {

            is JSONArray -> (0 until raw.length()).mapNotNull { raw.optString(it) }

            is String -> listOf(raw)

            else -> emptyList()

        }

        return values.map { it.trim() }.filter { it.isNotEmpty() }

    }



    private suspend fun resolveEffectiveHosts(cfg: AppConfig): List<String> {

        val baseHosts = ApiHostUtils.normalizeAndDedupeApiHosts(cfg.hosts)

        if (cfg.dnsTxtDomains.isEmpty()) return baseHosts



        val txtHosts = dnsTxtService.resolveApiHostsFromDnsTxt(cfg.dnsTxtDomains)

        if (txtHosts.isEmpty()) return baseHosts

        return ApiHostUtils.normalizeAndDedupeApiHosts(txtHosts + baseHosts)

    }



    private suspend fun applyConfig(cfg: AppConfig, persistCache: Boolean): AppConfig {

        appConfig = cfg

        effectiveHosts = resolveEffectiveHosts(cfg)

        if (effectiveHosts.isEmpty()) throw IllegalStateException("AppConfig 无可用 hosts")



        val raced = raceApiHosts(effectiveHosts)

        apiBaseUrl = raced ?: normalizeApiUrl(effectiveHosts.first(), cfg.apiPrefix)

        if (persistCache) {

            saveCache(cfg, apiBaseUrl!!, effectiveHosts)

        }

        return cfg

    }



    /** 并行探测，首个可用 host 立即返回并取消其余请求 */

    private suspend fun raceApiHosts(hosts: List<String>): String? = coroutineScope {

        if (hosts.isEmpty()) return@coroutineScope null



        val winner = CompletableDeferred<String?>()

        val children = hosts.map { host ->

            launch(Dispatchers.IO) {

                if (winner.isCompleted) return@launch

                val url = normalizeApiUrl(host, appConfig?.apiPrefix)

                if (pingApi(url)) {

                    winner.complete(url)

                    AppLog.d("config", "API 线路可用: $url")

                }

            }

        }

        val timeoutJob = launch {

            delay(HOST_RACE_TIMEOUT_MS)

            if (!winner.isCompleted) winner.complete(null)

        }



        try {

            withTimeoutOrNull(HOST_RACE_TIMEOUT_MS + 200) {

                winner.await()

            }

        } finally {

            children.forEach { it.cancel() }

            timeoutJob.cancel()

        }

    }



    private fun pingApi(baseUrl: String): Boolean {

        return runCatching {

            val request = okhttp3.Request.Builder()

                .url("$baseUrl/guest/comm/config")

                .header("User-Agent", "ProxyDesktop-Android")

                .get()

                .build()

            pingClient.newCall(request).execute().use { it.isSuccessful }

        }.getOrDefault(false)

    }



    fun setManualBaseUrl(url: String) {

        apiBaseUrl = normalizeApiUrl(url, appConfig?.apiPrefix)

    }



    data class BootstrapFile(val sources: List<BootstrapSource> = emptyList())

    data class BootstrapSource(val url: String, val encryption_key: String? = null) {

        val encryptionKey: String? get() = encryption_key

    }



    private data class ConfigCache(

        val cachedAt: Long,

        val apiBaseUrl: String,

        val effectiveHosts: List<String>,

        val config: AppConfig

    )



    companion object {

        private const val CACHE_FILE_NAME = "remote_config_cache.json"

        private const val SOURCE_RACE_TIMEOUT_MS = 10_000L

        private const val HOST_RACE_TIMEOUT_MS = 5_000L

    }

}


