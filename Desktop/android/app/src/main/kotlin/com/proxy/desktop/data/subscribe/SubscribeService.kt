package com.proxy.desktop.data.subscribe

import android.util.Base64
import com.proxy.desktop.data.api.HttpClientFactory
import com.proxy.desktop.data.models.ProxyNode
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.util.regex.Pattern

/** 对齐 Desktop subscribe-service.ts */
class SubscribeService(private val profilesDir: File) {
    private val client: OkHttpClient = HttpClientFactory.createFast()

    val profileFile: File get() = File(profilesDir, "default.yaml")

    companion object {
        /** 本地订阅缓存有效期：与 Flutter shouldRefreshRemote 默认间隔对齐 */
        const val CACHE_FRESH_MS = 5 * 60 * 1000L
    }

    fun normalizeSubscribeEndpoint(url: String): String {
        var u = url.trim()
        u = u.replace(Regex("([?&])flag=meta(&|$)"), "$1").trimEnd('?', '&')
        return u
    }

    fun isCacheFresh(
        url: String,
        boundUrl: String?,
        cachedAt: Long,
        maxAgeMs: Long = CACHE_FRESH_MS
    ): Boolean {
        if (boundUrl.isNullOrBlank() || cachedAt <= 0L) return false
        if (normalizeSubscribeEndpoint(url) != normalizeSubscribeEndpoint(boundUrl)) return false
        if (!profileFile.exists()) return false
        if (System.currentTimeMillis() - cachedAt > maxAgeMs) return false
        return profileFile.readText().contains("proxies")
    }

    fun withMetaFlag(url: String): String {
        val u = url.trim()
        if (u.isEmpty()) return u
        if (u.contains("flag=meta")) return u
        return if (u.contains("?")) "$u&flag=meta" else "$u?flag=meta"
    }

    fun downloadSubscribe(url: String): String {
        profilesDir.mkdirs()
        val requestUrl = withMetaFlag(url)
        val request = Request.Builder()
            .url(requestUrl)
            .header(
                "User-Agent",
                "ClashMeta/1.0 (+https://github.com/MetaCubeX/mihomo) clash.meta/1.19.27"
            )
            .get()
            .build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) {
                throw IllegalStateException("订阅下载失败 HTTP ${response.code}")
            }
            val raw = response.body?.string()?.trim().orEmpty()
            val yaml = normalizeSubscribeBody(raw)
            if (!yaml.contains("proxies")) {
                throw IllegalStateException("订阅内容无效（无 proxies 字段）")
            }
            profileFile.writeText(yaml)
            return yaml
        }
    }

    fun touchCachedAt(): Long = System.currentTimeMillis()

    fun readCachedYaml(): String? {
        if (!profileFile.exists()) return null
        return profileFile.readText().takeIf { it.contains("proxies") }
    }

    fun parseNodesFromYaml(yaml: String): List<ProxyNode> {
        val parsed = SubscribeYamlParser.parse(yaml)
        if (parsed.isNotEmpty()) return parsed

        // 兜底：从 proxies 段提取全部名称
        return SubscribeYamlParser.extractProxyNames(yaml)
            .filter { SubscribeYamlParser.isLikelyServerNode(it) }
            .map { ProxyNode(name = it) }
    }

    private fun normalizeSubscribeBody(body: String): String {
        if (body.contains("proxies")) return body
        val trimmed = body.trim()
        if (trimmed.startsWith("{") || trimmed.startsWith("-")) return body

        runCatching {
            val decoded = String(Base64.decode(trimmed, Base64.DEFAULT), Charsets.UTF_8).trim()
            if (decoded.contains("proxies")) return decoded
        }
        runCatching {
            val decoded = String(Base64.decode(trimmed, Base64.URL_SAFE), Charsets.UTF_8).trim()
            if (decoded.contains("proxies")) return decoded
        }
        return body
    }
}

object SubscribeYamlParser {
    private val GROUP_TYPES = setOf(
        "select", "selector", "url-test", "urltest", "fallback",
        "load-balance", "loadbalance", "relay", "direct", "reject", "compatible", "pass", "dns"
    )
    private val SKIP_NAMES = setOf("DIRECT", "REJECT", "GLOBAL", "PASS", "COMPATIBLE", "自动选择", "故障转移")
    private val INFO_PATTERN = Pattern.compile(
        "剩余流量|距离下次|套餐到期|网址|禁止|到期|重置剩余|traffic|expire|reset",
        Pattern.CASE_INSENSITIVE
    )
    private val SERVER_PATTERN = Pattern.compile(
        """[-–—]|jp|hk|us|sg|tw|kr|uk|de|fr|au|ca|vpn|节点|日本|香港|台湾|美国|新加坡|韩国|英国|迪拜|越南|印度|马来|泰国|菲律宾|\d{1,3}\.\d{1,3}|\d{2,4}(ms|mb|gb)?""",
        Pattern.CASE_INSENSITIVE
    )

    fun parse(yaml: String): List<ProxyNode> {
        val catalog = buildCatalog(yaml)
        val groups = parseGroupsInternal(yaml)
        val groupNames = groups.map { it.first }.toSet()

        if (groups.isNotEmpty()) {
            val primary = groups.firstOrNull { it.second == "select" && it.first.uppercase() != "GLOBAL" }
                ?: groups.firstOrNull { it.second == "select" }
                ?: groups.firstOrNull { it.first.uppercase() != "GLOBAL" }
                ?: groups.first()

            return primary.third
                .filter { isSelectable(it, groupNames, catalog) }
                .map { ProxyNode(name = it, type = catalog[it] ?: "unknown") }
        }

        return extractProxyNames(yaml)
            .filter { isSelectable(it, groupNames, catalog) }
            .map { ProxyNode(name = it, type = catalog[it] ?: "unknown") }
    }

    fun extractProxyNames(yaml: String): List<String> {
        val names = linkedSetOf<String>()
        val block = extractSection(yaml, "proxies")
        var pendingItem = false
        for (line in block.lineSequence()) {
            val trimmed = line.trim()
            when {
                trimmed == "-" -> pendingItem = true
                pendingItem && trimmed.startsWith("name:") -> {
                    trimmed.removePrefix("name:").trim().trim('"', '\'').let(names::add)
                    pendingItem = false
                }
                trimmed.startsWith("-") -> {
                    pendingItem = false
                    parseFlowName(trimmed)?.let(names::add)
                }
                trimmed.isNotEmpty() && !trimmed.startsWith("name:") && !trimmed.contains(":") -> pendingItem = false
            }
        }
        if (names.isEmpty()) {
            Regex("""^\s*-\s*name:\s*['"]?([^'"\n]+?)['"]?\s*$""", RegexOption.MULTILINE)
                .findAll(block)
                .forEach { names.add(it.groupValues[1].trim()) }
        }
        return names.toList()
    }

    private fun buildCatalog(yaml: String): Map<String, String> {
        val catalog = mutableMapOf<String, String>()
        for (line in extractSection(yaml, "proxies").lineSequence()) {
            val trimmed = line.trim()
            if (!trimmed.startsWith("-")) continue
            val name = parseFlowName(trimmed) ?: continue
            Regex("""type:\s*(\w+)""").find(trimmed)?.groupValues?.get(1)?.let {
                catalog[name] = it
            }
        }
        return catalog
    }

    fun pickPrimaryGroup(yaml: String): String? {
        val groups = parseGroupsInternal(yaml)
        return groups.firstOrNull { it.second == "select" && it.first.uppercase() != "GLOBAL" }?.first
            ?: groups.firstOrNull { it.second == "select" }?.first
            ?: groups.firstOrNull { it.first.uppercase() != "GLOBAL" }?.first
            ?: groups.firstOrNull()?.first
    }

    private fun parseGroupsInternal(yaml: String): List<Triple<String, String, List<String>>> {
        val result = mutableListOf<Triple<String, String, List<String>>>()
        val block = extractSection(yaml, "proxy-groups")

        for (line in block.lineSequence()) {
            val trimmed = line.trim()
            if (!trimmed.startsWith("-")) continue
            val name = parseFlowName(trimmed) ?: continue
            val type = Regex("""type:\s*(\w+)""").find(trimmed)?.groupValues?.get(1) ?: "select"
            val inline = Regex("""proxies:\s*\[([\s\S]*?)]""").find(trimmed)?.groupValues?.get(1)
            val members = if (inline != null) {
                parseInlineList(inline)
            } else {
                emptyList()
            }
            if (members.isNotEmpty()) result.add(Triple(name, type, members))
        }

        if (result.isNotEmpty()) return result

        val chunks = block.split(Regex("""\n(?=\s*-\s*name:)"""))
        for (chunk in chunks) {
            val name = Regex("""^\s*-\s*name:\s*['"]?([^'"\n]+?)['"]?\s*$""", RegexOption.MULTILINE)
                .find(chunk)?.groupValues?.get(1)?.trim() ?: continue
            val type = Regex("""^\s*type:\s*(\S+)""", RegexOption.MULTILINE)
                .find(chunk)?.groupValues?.get(1) ?: "select"
            val memberBlock = Regex("""^\s*proxies:\s*\n([\s\S]*?)(?=^\s*\w|\Z)""", RegexOption.MULTILINE)
                .find(chunk)?.groupValues?.get(1).orEmpty()
            val members = Regex("""^\s*-\s*['"]?([^'"\n]+?)['"]?\s*$""", RegexOption.MULTILINE)
                .findAll(memberBlock)
                .map { it.groupValues[1].trim() }
                .toList()
            if (members.isNotEmpty()) result.add(Triple(name, type, members))
        }
        return result
    }

    private fun extractSection(yaml: String, key: String): String {
        val re = Regex("""^$key:\s*\n([\s\S]*?)(?=^[a-zA-Z][\w-]*:\s*|\Z)""", RegexOption.MULTILINE)
        return re.find(yaml)?.groupValues?.get(1).orEmpty()
    }

    private fun parseFlowName(text: String): String? {
        Regex("""name:\s*['"]([^'"]+)['"]""").find(text)?.groupValues?.get(1)?.trim()?.let { return it }
        return Regex("""name:\s*([^,}]+)""").find(text)?.groupValues?.get(1)?.trim()
    }

    private fun parseInlineList(raw: String): List<String> {
        val items = mutableListOf<String>()
        var cur = StringBuilder()
        var inQuote = false
        var quote = ' '
        for (c in raw) {
            when {
                (c == '\'' || c == '"') && !inQuote -> {
                    inQuote = true
                    quote = c
                }
                inQuote && c == quote -> {
                    inQuote = false
                    items.add(cur.toString())
                    cur = StringBuilder()
                }
                inQuote -> cur.append(c)
                c == ',' -> {
                    if (cur.isNotBlank()) items.add(cur.toString().trim())
                    cur = StringBuilder()
                }
                c != ' ' -> cur.append(c)
            }
        }
        if (cur.isNotBlank()) items.add(cur.toString().trim())
        return items.filter { it.isNotEmpty() }
    }

    private fun isSelectable(name: String, groupNames: Set<String>, catalog: Map<String, String>): Boolean {
        val n = name.trim()
        if (n.isEmpty() || SKIP_NAMES.contains(n.uppercase())) return false
        if (groupNames.contains(n)) return false
        if (isInfoNode(n)) return false
        val type = catalog[n]?.lowercase().orEmpty()
        if (type.isNotEmpty() && GROUP_TYPES.contains(type)) return false
        if (catalog.containsKey(n)) return true
        return isLikelyServerNode(n)
    }

    fun isLikelyServerNode(name: String): Boolean {
        val n = name.trim()
        if (n.isEmpty()) return false
        if (n.equals("direct", true) || n.equals("reject", true)) return false
        if (Regex("""pass(-|\s)?rule""", RegexOption.IGNORE_CASE).containsMatchIn(n)) return false
        if (Regex("""\bpass\b""", RegexOption.IGNORE_CASE).containsMatchIn(n)) return false
        return SERVER_PATTERN.matcher(n).find() || !isInfoNode(n)
    }

    private fun isInfoNode(name: String): Boolean = INFO_PATTERN.matcher(name.trim()).find()
}
