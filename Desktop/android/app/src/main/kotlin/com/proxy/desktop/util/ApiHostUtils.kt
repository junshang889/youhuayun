package com.proxy.desktop.util

import java.net.URI

/** 对齐 Desktop/api-host-utils.ts 与 Flutter ApiHostUtils */
object ApiHostUtils {
    fun isValidApiHost(host: String): Boolean {
        return runCatching {
            val uri = URI(host.trim())
            val scheme = uri.scheme?.lowercase()
            (scheme == "http" || scheme == "https") && !uri.host.isNullOrBlank()
        }.getOrDefault(false)
    }

    fun normalizeAndDedupeApiHosts(hosts: Iterable<String>, maxCount: Int? = null): List<String> {
        val result = mutableListOf<String>()
        val seen = mutableSetOf<String>()
        for (raw in hosts) {
            val host = raw.trim()
            if (host.isEmpty() || !isValidApiHost(host) || !seen.add(host)) continue
            result.add(host)
            if (maxCount != null && result.size >= maxCount) break
        }
        return result
    }
}
