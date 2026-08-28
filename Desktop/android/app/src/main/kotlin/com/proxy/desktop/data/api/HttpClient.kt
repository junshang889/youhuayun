package com.proxy.desktop.data.api

import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

object HttpClientFactory {
    fun create(): OkHttpClient = buildClient(connectSec = 12, readSec = 12)

    /** 启动阶段探测 API，避免每个 host 等 20s 导致一直转圈 */
    fun createFast(): OkHttpClient = buildClient(connectSec = 4, readSec = 4)

    /** DNS-over-HTTPS 查询，超时需短于启动链路总预算 */
    fun createDoh(): OkHttpClient = buildClient(connectSec = 2, readSec = 2)

    /** 启动阶段探测 API，超时过长会导致登录页长时间卡在「配置加载中」 */
    fun createPing(): OkHttpClient = buildClient(connectSec = 3, readSec = 3)

    private fun buildClient(connectSec: Long, readSec: Long): OkHttpClient =
        OkHttpClient.Builder()
            .connectTimeout(connectSec, TimeUnit.SECONDS)
            .readTimeout(readSec, TimeUnit.SECONDS)
            .writeTimeout(readSec, TimeUnit.SECONDS)
            .build()

    fun getText(client: OkHttpClient, url: String): String {
        val request = Request.Builder()
            .url(url)
            .header("User-Agent", USER_AGENT)
            .get()
            .build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw IllegalStateException("HTTP ${response.code}")
            return response.body?.string()?.trim().orEmpty()
        }
    }

    private const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
}

fun normalizeApiUrl(input: String, apiPrefix: String? = null): String {
    var u = input.trim()
    if (u.isEmpty()) return u
    if (!Regex("^https?://", RegexOption.IGNORE_CASE).containsMatchIn(u)) {
        u = "https://$u"
    }
    u = u.removeSuffix("/")
    val prefixRaw = apiPrefix?.trim()?.takeIf { it.isNotEmpty() } ?: "/api/v1"
    val prefix = if (prefixRaw.startsWith("/")) prefixRaw.removeSuffix("/") else "/$prefixRaw".removeSuffix("/")
    val hasStandardApi = Regex("/api/v\\d+$", RegexOption.IGNORE_CASE).containsMatchIn(u)
    val hasCustomPrefix = prefix.isNotEmpty() && u.lowercase().endsWith(prefix.lowercase())
    if (!hasStandardApi && !hasCustomPrefix) {
        u = "$u$prefix"
    }
    return u
}
