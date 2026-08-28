package com.proxy.desktop.ui.localization

import com.proxy.desktop.data.preferences.AccentColor
import com.proxy.desktop.data.preferences.AppLanguage

object AppStrings {
    private val zh = mapOf(
        "tabConnect" to "连接",
        "tabAccelerate" to "加速",
        "tabProfile" to "个人中心",
        "tabAccount" to "我的",
        "tabMore" to "更多",
        "moreTitle" to "更多",
        "preferences" to "偏好设置",
        "preferencesSubtitle" to "主题与语言",
        "runtimeLogs" to "运行日志",
        "runtimeLogsSubtitle" to "连接步骤与调试信息",
        "about" to "关于",
        "prefTitle" to "偏好设置",
        "themeSettings" to "主题设置",
        "themeSettingsHint" to "选择您喜欢的显示主题",
        "themeSystem" to "跟随系统",
        "themeLight" to "浅色",
        "themeDark" to "深色",
        "languageSettings" to "语言设置",
        "languageSettingsHint" to "选择您的首选语言",
        "accentDefault" to "默认",
        "accentRose" to "Rose",
        "accentPink" to "Pink",
        "accentPurple" to "Purple",
        "accentIndigo" to "Indigo",
        "accentBlue" to "Blue",
        "accentCyan" to "Cyan",
        "accentEmerald" to "Emerald",
        "accentGreen" to "Green",
        "accentOrange" to "Orange",
        "accentRed" to "Red",
        "accentNeutral" to "Neutral",
        "accentYellow" to "Yellow",
        "langEnglish" to "English",
        "langChinese" to "中文",
        "langChineseTw" to "繁體中文",
        "langKorean" to "한국인",
        "langJapanese" to "日本語",
        "langVietnamese" to "Tiếng Việt",
        "langPersian" to "فارسی",
        "clearLogs" to "清空",
        "liveLogs" to "实时日志",
        "logsEmpty" to "连接 VPN 后此处会显示步骤日志",
        "version" to "版本",
        "nodes" to "节点",
        "saved" to "设置已保存"
    )

    private val en = mapOf(
        "tabConnect" to "Connect",
        "tabAccelerate" to "Accelerate",
        "tabProfile" to "Profile",
        "tabAccount" to "Account",
        "tabMore" to "More",
        "moreTitle" to "More",
        "preferences" to "Preferences",
        "preferencesSubtitle" to "Theme & language",
        "runtimeLogs" to "Runtime logs",
        "runtimeLogsSubtitle" to "VPN steps and debug output",
        "about" to "About",
        "prefTitle" to "Preferences",
        "themeSettings" to "Theme",
        "themeSettingsHint" to "Choose your display theme",
        "themeSystem" to "System",
        "themeLight" to "Light",
        "themeDark" to "Dark",
        "languageSettings" to "Language",
        "languageSettingsHint" to "Choose your preferred language",
        "accentDefault" to "Default",
        "accentRose" to "Rose",
        "accentPink" to "Pink",
        "accentPurple" to "Purple",
        "accentIndigo" to "Indigo",
        "accentBlue" to "Blue",
        "accentCyan" to "Cyan",
        "accentEmerald" to "Emerald",
        "accentGreen" to "Green",
        "accentOrange" to "Orange",
        "accentRed" to "Red",
        "accentNeutral" to "Neutral",
        "accentYellow" to "Yellow",
        "langEnglish" to "English",
        "langChinese" to "中文",
        "langChineseTw" to "繁體中文",
        "langKorean" to "한국인",
        "langJapanese" to "日本語",
        "langVietnamese" to "Tiếng Việt",
        "langPersian" to "فارسی",
        "clearLogs" to "Clear",
        "liveLogs" to "Live logs",
        "logsEmpty" to "VPN connection logs will appear here",
        "version" to "Version",
        "nodes" to "Nodes",
        "saved" to "Settings saved"
    )

    fun get(language: AppLanguage, key: String): String {
        val table = if (language == AppLanguage.English) en else zh
        return table[key] ?: zh[key] ?: key
    }

    fun accentLabel(language: AppLanguage, accent: AccentColor): String =
        get(language, accent.labelKey)

    fun languageLabel(language: AppLanguage, target: AppLanguage): String =
        get(language, target.labelKey)
}
