package com.proxy.desktop.data.models

data class AppConfig(
    val authentication: String,
    val hosts: List<String>,
    /** OSS 自定义 API 前缀，如 /api/v1；不设置则用默认 */
    val apiPrefix: String? = null,
    val panelType: String = "v2board",
    val chatType: String = "none",
    val chatLink: String = "",
    val hostSource: String = "",
    val fallbackProxies: List<String> = emptyList(),
    val logoUrl: String = "",
    val appDescription: String = "",
    val hasOnlineSupport: Boolean = false,
    val noticeEnabled: Boolean = false,
    val inviteLink: String = "",
    val dnsTxtDomains: List<String> = emptyList()
)

data class PanelSession(
    val isLoggedIn: Boolean = false,
    val email: String? = null,
    val authData: String? = null,
    val brandName: String? = null,
    val apiBaseUrl: String? = null,
    val error: String? = null,
    val subscribe: UserSubscribe? = null
)

data class UserSubscribe(
    val planId: Int? = null,
    val expiredAt: Long? = null,
    val upload: Long? = null,
    val download: Long? = null,
    val transferEnable: Long? = null,
    val subscribeUrl: String? = null,
    val email: String? = null,
    val planName: String? = null
)

data class ProxyNode(
    val name: String,
    val type: String = "unknown",
    val delay: Int? = null
)

data class ProxyState(
    val nodes: List<ProxyNode> = emptyList(),
    val activeGroup: String = "",
    val selectedNode: String = "",
    val source: String = "none"
)

data class DelayTestState(
    val running: Boolean = false,
    val done: Int = 0,
    val total: Int = 0,
    val testingNodes: Set<String> = emptySet()
)

data class VpnStatus(
    val coreReady: Boolean = false,
    val running: Boolean = false,
    val message: String = "未初始化"
)

/** Core getTraffic 返回的当前上传/下载速率（字节/秒） */
data class TrafficSnapshot(
    val up: Long = 0,
    val down: Long = 0
)

data class BootstrapStatus(
    val configLoaded: Boolean = false,
    val error: String? = null,
    val apiBaseUrl: String? = null
)

data class LoginResult(
    val authData: String,
    val token: String
)

/** 对齐 Clients/lib/panel/models/guest_config.dart — /guest/comm/config */
data class GuestConfig(
    val emailWhitelistSuffix: List<String> = emptyList(),
    val isEmailVerify: Boolean = false,
    val isInviteForce: Boolean = false,
    val logoUrl: String = ""
) {
    companion object {
        fun fromJson(json: org.json.JSONObject): GuestConfig {
            val suffixRaw = json.opt("email_whitelist_suffix")
            val suffixes = when (suffixRaw) {
                is org.json.JSONArray -> (0 until suffixRaw.length())
                    .mapNotNull { i -> suffixRaw.optString(i).trim().takeIf { it.isNotEmpty() } }
                else -> emptyList()
            }
            return GuestConfig(
                emailWhitelistSuffix = suffixes,
                isEmailVerify = parseBool(json, "is_email_verify", "isEmailVerify"),
                isInviteForce = parseBool(json, "is_invite_force", "isInviteForce"),
                logoUrl = json.optString("logo_url", json.optString("logo", "")).trim()
            )
        }

        private fun parseBool(json: org.json.JSONObject, vararg keys: String): Boolean {
            for (key in keys) {
                if (!json.has(key)) continue
                return when (val v = json.opt(key)) {
                    is Boolean -> v
                    is Number -> v.toInt() == 1
                    is String -> {
                        val n = v.trim().lowercase()
                        n == "1" || n == "true"
                    }
                    else -> false
                }
            }
            return false
        }
    }
}
