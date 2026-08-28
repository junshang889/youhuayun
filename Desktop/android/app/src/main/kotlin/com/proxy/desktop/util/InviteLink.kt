package com.proxy.desktop.util

import java.net.URL

fun deriveSiteOrigin(hostSource: String?, apiBaseUrl: String?): String {
    hostSource?.trim()?.takeIf { it.isNotEmpty() }?.let {
        return it.replace(Regex("/+$"), "")
    }
    val api = apiBaseUrl?.trim().orEmpty()
    if (api.isEmpty()) return ""
    return runCatching {
        val url = URL(api)
        val path = url.path
            .replace(Regex("/api/v\\d+/?$", RegexOption.IGNORE_CASE), "")
            .replace(Regex("/api/?$", RegexOption.IGNORE_CASE), "")
        val base = "${url.protocol}://${url.host}${url.port.takeIf { it != -1 && it != url.defaultPort }?.let { ":$it" } ?: ""}$path"
        base.replace(Regex("/+$"), "").ifEmpty { url.protocol + "://" + url.host }
    }.getOrDefault("")
}

fun resolveInviteLinkBase(
    inviteLink: String?,
    hostSource: String?,
    apiBaseUrl: String?
): String {
    inviteLink?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
    val origin = deriveSiteOrigin(hostSource, apiBaseUrl)
    if (origin.isEmpty()) return ""
    return "$origin/#/register?code="
}

fun buildInviteUrl(base: String, code: String): String {
    val trimmedBase = base.trim()
    val trimmedCode = code.trim()
    if (trimmedBase.isEmpty() || trimmedCode.isEmpty()) return ""
    val baseClean = trimmedBase.replace(Regex("/+$"), "")
    if (baseClean.contains("{code}")) return baseClean.replace("{code}", trimmedCode)
    if (baseClean.endsWith("=") || baseClean.endsWith("/") || baseClean.contains("?") ||
        baseClean.contains("&") || baseClean.endsWith("-")
    ) {
        return "$baseClean$trimmedCode"
    }
    return "$baseClean/$trimmedCode"
}

fun sanitizeNoticeHtml(content: String): String =
    content
        .replace(Regex("<script[\\s\\S]*?</script>", RegexOption.IGNORE_CASE), "")
        .replace(Regex("\\son\\w+\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)", RegexOption.IGNORE_CASE), "")
