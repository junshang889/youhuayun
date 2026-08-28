package com.proxy.desktop.data.config

import com.proxy.desktop.data.api.HttpClientFactory
import com.proxy.desktop.util.ApiHostUtils
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

/** 对齐 Desktop/src/main/services/dns-txt-service.ts */
class DnsTxtService {
    private val client: OkHttpClient = HttpClientFactory.createDoh()

    private val domainCache = ConcurrentHashMap<String, CacheEntry>()

    suspend fun resolveApiHostsFromDnsTxt(dnsTxtDomains: List<String>): List<String> =
        withContext(Dispatchers.IO) {
            val domains = dnsTxtDomains.map { it.trim() }.filter { it.isNotEmpty() }.distinct().take(MAX_DOMAINS)
            if (domains.isEmpty()) return@withContext emptyList()

            val hosts = mutableListOf<String>()
            val hostSeen = mutableSetOf<String>()

            withTimeoutOrNull(RESOLVE_TIMEOUT_MS) {
                for (domain in domains) {
                    for (host in resolveSingleDomain(domain)) {
                        if (hostSeen.add(host)) {
                            hosts.add(host)
                            if (hosts.size >= MAX_HOSTS) return@withTimeoutOrNull
                        }
                    }
                }
            }

            if (hosts.isNotEmpty()) return@withContext hosts

            val now = System.currentTimeMillis()
            for (domain in domains) {
                val cached = domainCache[domain] ?: continue
                if (cached.expiresAt <= now) continue
                for (host in cached.hosts) {
                    if (hostSeen.add(host)) {
                        hosts.add(host)
                        if (hosts.size >= MAX_HOSTS) break
                    }
                }
            }
            hosts
        }

    private suspend fun resolveSingleDomain(domain: String): List<String> {
        val now = System.currentTimeMillis()
        domainCache[domain]?.let { if (it.expiresAt > now) return it.hosts }

        val hosts = coroutineScope {
            val result = CompletableDeferred<List<String>>()
            val jobs = DOH_ENDPOINTS.map { endpoint ->
                async(Dispatchers.IO) {
                    runCatching {
                        val url = "$endpoint?name=$domain&type=TXT"
                        val body = HttpClientFactory.getText(client, url)
                        val json = JSONObject(body)
                        val answers = json.optJSONArray("Answer") ?: JSONArray()
                        val payloads = mutableListOf<String>()
                        for (i in 0 until answers.length()) {
                            val item = answers.optJSONObject(i) ?: continue
                            if (item.optInt("type", 0) != 16) continue
                            decodeTxtData(item.optString("data", "")).takeIf { it.isNotEmpty() }?.let(payloads::add)
                        }
                        val resolved = mutableListOf<String>()
                        val seen = mutableSetOf<String>()
                        for (payload in payloads) {
                            for (host in extractHostsFromPayload(payload)) {
                                if (seen.add(host)) {
                                    resolved.add(host)
                                    if (resolved.size >= MAX_HOSTS) break
                                }
                            }
                        }
                        if (resolved.isNotEmpty() && !result.isCompleted) {
                            result.complete(resolved)
                        }
                    }
                }
            }
            try {
                withTimeoutOrNull(ENDPOINT_TIMEOUT_MS) {
                    result.await()
                } ?: emptyList()
            } finally {
                jobs.forEach { it.cancel() }
            }
        }

        if (hosts.isNotEmpty()) {
            domainCache[domain] = CacheEntry(hosts, now + SUCCESS_TTL_MS)
            return hosts
        }
        domainCache[domain] = CacheEntry(emptyList(), now + FAILURE_TTL_MS)
        return emptyList()
    }

    private fun decodeTxtData(raw: String): String {
        val matches = Regex("\"((?:\\\\.|[^\"\\\\])*)\"").findAll(raw).toList()
        if (matches.isNotEmpty()) {
            return matches.joinToString("") { match ->
                match.groupValues[1]
                    .replace("\\\"", "\"")
                    .replace("\\'", "'")
                    .replace("\\/", "/")
                    .replace("\\\\", "\\")
            }
        }
        var text = raw.trim()
        if (text.length >= 2 &&
            ((text.startsWith("\"") && text.endsWith("\"")) || (text.startsWith("'") && text.endsWith("'")))
        ) {
            text = text.substring(1, text.length - 1)
        }
        return text
    }

    private fun extractHostsFromPayload(payload: String): List<String> {
        fun tryJson(): List<String> = runCatching {
            val decoded = JSONObject(payload)
            when (val h = decoded.opt("h")) {
                is JSONArray -> (0 until h.length()).mapNotNull { h.optString(it).takeIf { s -> s.isNotBlank() } }
                is String -> listOfNotNull(h.trim().takeIf { it.isNotEmpty() })
                else -> emptyList()
            }
        }.getOrDefault(emptyList())

        fun tryRegex(): List<String> =
            Regex("https?://[^\\s'\"\\\\,\\]}]+", RegexOption.IGNORE_CASE)
                .findAll(payload)
                .map { it.value }
                .toList()

        for (fn in listOf(::tryJson, ::tryRegex)) {
            val hosts = ApiHostUtils.normalizeAndDedupeApiHosts(fn())
            if (hosts.isNotEmpty()) return hosts
        }
        return emptyList()
    }

    private data class CacheEntry(val hosts: List<String>, val expiresAt: Long)

    companion object {
        private val DOH_ENDPOINTS = listOf(
            "https://dns.alidns.com/resolve",
            "https://doh.pub/dns-query"
        )
        private const val MAX_DOMAINS = 5
        private const val MAX_HOSTS = 20
        private const val RESOLVE_TIMEOUT_MS = 2_000L
        private const val ENDPOINT_TIMEOUT_MS = 1_200L
        private const val SUCCESS_TTL_MS = 5 * 60_000L
        private const val FAILURE_TTL_MS = 45_000L
    }
}
