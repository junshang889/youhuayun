package com.proxy.desktop.data.store

import android.content.Context
import android.content.SharedPreferences
import com.proxy.desktop.data.preferences.AccentColor
import com.proxy.desktop.data.preferences.AppLanguage
import com.proxy.desktop.data.preferences.ThemeMode
import com.proxy.desktop.data.preferences.UserPreferences
import org.json.JSONObject

/** 对齐 Electron appStore（electron-store） */
class AppStore(context: Context) {
    private val prefs: SharedPreferences =
        context.getSharedPreferences("proxy_desktop", Context.MODE_PRIVATE)

    fun getString(key: String, default: String = ""): String = prefs.getString(key, default) ?: default

    fun setString(key: String, value: String) {
        prefs.edit().putString(key, value).apply()
    }

    fun getBoolean(key: String, default: Boolean = false): Boolean = prefs.getBoolean(key, default)

    fun setBoolean(key: String, value: Boolean) {
        prefs.edit().putBoolean(key, value).apply()
    }

    fun getLong(key: String, default: Long = 0L): Long = prefs.getLong(key, default)

    fun setLong(key: String, value: Long) {
        prefs.edit().putLong(key, value).apply()
    }

    fun getPopupNoticeTime(noticeId: Int): Long = getLong("popup_notice_$noticeId")

    fun setPopupNoticeTime(noticeId: Int, timeMs: Long) = setLong("popup_notice_$noticeId", timeMs)

    var rememberLogin: Boolean
        get() = getBoolean("rememberLogin", true)
        set(v) = setBoolean("rememberLogin", v)

    var authData: String
        get() = getString("authData")
        set(v) = setString("authData", v)

    var token: String
        get() = getString("token")
        set(v) = setString("token", v)

    var email: String
        get() = getString("email")
        set(v) = setString("email", v)

    var apiBaseUrl: String
        get() = getString("apiBaseUrl")
        set(v) = setString("apiBaseUrl", v)

    var selectedNode: String
        get() = getString("selectedNode")
        set(v) = setString("selectedNode", v)

    var selectedGroup: String
        get() = getString("selectedGroup")
        set(v) = setString("selectedGroup", v)

    var proxyMode: String
        get() = getString("proxyMode", "rule")
        set(v) = setString("proxyMode", v)

    fun getNodeDelays(): Map<String, Int> {
        val json = getString("nodeDelays")
        if (json.isBlank()) return emptyMap()
        return runCatching {
            val obj = JSONObject(json)
            buildMap {
                obj.keys().forEachRemaining { key ->
                    put(key, obj.optInt(key, -1))
                }
            }
        }.getOrDefault(emptyMap())
    }

    fun setNodeDelays(delays: Map<String, Int>) {
        val obj = JSONObject()
        delays.forEach { (k, v) -> obj.put(k, v) }
        setString("nodeDelays", obj.toString())
    }

    var dismissedSubscribeAlertKey: String
        get() = getString("dismissedSubscribeAlertKey")
        set(v) = setString("dismissedSubscribeAlertKey", v)

    var boundSubscribeUrl: String
        get() = getString("boundSubscribeUrl")
        set(v) = setString("boundSubscribeUrl", v)

    var subscribeCachedAt: Long
        get() = getLong("subscribeCachedAt")
        set(v) = setLong("subscribeCachedAt", v)

    fun loadUserPreferences(): UserPreferences = UserPreferences(
        themeMode = runCatching { ThemeMode.valueOf(getString("themeMode", "System")) }
            .getOrDefault(ThemeMode.System),
        accentColor = AccentColor.fromId(getString("accentColor", "default")),
        language = AppLanguage.fromCode(getString("appLanguage", "zh"))
    )

    fun saveUserPreferences(preferences: UserPreferences) {
        prefs.edit()
            .putString("themeMode", preferences.themeMode.name)
            .putString("accentColor", preferences.accentColor.id)
            .putString("appLanguage", preferences.language.code)
            .apply()
    }

    fun saveSubscribeSnapshot(sub: com.proxy.desktop.data.models.UserSubscribe) {
        val obj = org.json.JSONObject().apply {
            sub.planId?.let { put("plan_id", it) }
            sub.expiredAt?.let { put("expired_at", it) }
            sub.upload?.let { put("u", it) }
            sub.download?.let { put("d", it) }
            sub.transferEnable?.let { put("transfer_enable", it) }
            sub.subscribeUrl?.let { put("subscribe_url", it) }
            sub.email?.let { put("email", it) }
            sub.planName?.let { put("plan_name", it) }
        }
        setString("subscribeSnapshot", obj.toString())
    }

    fun loadSubscribeSnapshot(): com.proxy.desktop.data.models.UserSubscribe? {
        val json = getString("subscribeSnapshot")
        if (json.isBlank()) return null
        return runCatching {
            val obj = org.json.JSONObject(json)
            com.proxy.desktop.data.models.UserSubscribe(
                planId = obj.optInt("plan_id").takeIf { obj.has("plan_id") && !obj.isNull("plan_id") },
                expiredAt = obj.optLong("expired_at").takeIf { obj.has("expired_at") },
                upload = obj.optLong("u").takeIf { obj.has("u") },
                download = obj.optLong("d").takeIf { obj.has("d") },
                transferEnable = obj.optLong("transfer_enable").takeIf { obj.has("transfer_enable") },
                subscribeUrl = obj.optString("subscribe_url").takeIf { it.isNotBlank() },
                email = obj.optString("email").takeIf { it.isNotBlank() },
                planName = obj.optString("plan_name").takeIf { it.isNotBlank() }
            )
        }.getOrNull()
    }

    fun clearAuth() {
        val keepEmail = rememberLogin
        prefs.edit()
            .remove("authData")
            .remove("token")
            .apply {
                if (!keepEmail) remove("email")
                remove("selectedNode")
                remove("selectedGroup")
                remove("dismissedSubscribeAlertKey")
                remove("boundSubscribeUrl")
                remove("subscribeCachedAt")
                remove("subscribeSnapshot")
            }
            .apply()
    }
}
