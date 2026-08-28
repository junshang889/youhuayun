package com.proxy.desktop.util

import java.net.URL

fun normalizeChatLink(rawLink: String): String {
    val link = rawLink.trim()
    if (link.isEmpty()) return ""
    tryAddHttpsScheme(link)?.let { return it }
    return link
}

private fun tryAddHttpsScheme(link: String): String? {
    val lower = link.lowercase()
    val looksLikeDomain = link.contains('.') ||
        lower.startsWith("localhost") ||
        lower.startsWith("127.0.0.1")
    if (!looksLikeDomain) return null
    runCatching {
        val uri = URL(link)
        if (uri.protocol.isNotEmpty()) return null
    }
    return runCatching {
        URL("https://$link").toString()
    }.getOrNull()
}

fun isXiaoYinZhiSupportUrl(url: String): Boolean = runCatching {
    val path = URL(url).path.lowercase()
    path.contains("/embed") || path.contains("/chat")
}.getOrDefault(false)

data class SupportAutoLogin(
    val authData: String,
    val userToken: String,
    val siteOrigin: String? = null,
    val siteId: String? = null
)

fun applyAutoLoginToUrl(baseUrl: String, login: SupportAutoLogin): String {
    if (!isXiaoYinZhiSupportUrl(baseUrl)) return baseUrl
    val uri = URL(baseUrl)
    val params = buildString {
        append("authData=${encode(login.authData)}")
        append("&userToken=${encode(login.userToken)}")
        login.siteId?.let { append("&siteId=${encode(it)}") }
        login.siteOrigin?.let { append("&siteOrigin=${encode(it)}") }
    }
    val base = baseUrl.substringBefore('#')
    return "$base#$params"
}

private fun encode(value: String): String =
    java.net.URLEncoder.encode(value, Charsets.UTF_8.name())

fun buildSupportUrl(
    chatType: String,
    chatLink: String,
    hostSource: String,
    authData: String? = null,
    token: String? = null
): String? {
    if (chatType == "none" || chatLink.isBlank()) return null
    val normalized = normalizeChatLink(chatLink)
    if (normalized.isBlank()) return null
    if (!authData.isNullOrBlank()) {
        return applyAutoLoginToUrl(
            normalized,
            SupportAutoLogin(
                authData = authData.trim(),
                userToken = token?.trim()?.takeIf { it.isNotEmpty() } ?: authData.trim(),
                siteOrigin = hostSource.trim().takeIf { it.isNotEmpty() },
                siteId = "site_1"
            )
        )
    }
    return normalized
}
