package com.proxy.desktop.data.preferences

import androidx.compose.ui.graphics.Color

enum class ThemeMode { System, Light, Dark }

enum class AccentColor(val id: String, val labelKey: String, val color: Long) {
    Default("default", "accentDefault", 0xFF3D7EFF),
    Rose("rose", "accentRose", 0xFFF43F5E),
    Pink("pink", "accentPink", 0xFFEC4899),
    Purple("purple", "accentPurple", 0xFFA855F7),
    Indigo("indigo", "accentIndigo", 0xFF6366F1),
    Blue("blue", "accentBlue", 0xFF3B82F6),
    Cyan("cyan", "accentCyan", 0xFF06B6D4),
    Emerald("emerald", "accentEmerald", 0xFF10B981),
    Green("green", "accentGreen", 0xFF22C55E),
    Orange("orange", "accentOrange", 0xFFF97316),
    Red("red", "accentRed", 0xFFEF4444),
    Neutral("neutral", "accentNeutral", 0xFF737373),
    Yellow("yellow", "accentYellow", 0xFFEAB308);

    companion object {
        fun fromId(id: String): AccentColor =
            entries.find { it.id == id } ?: Default
    }
}

enum class AppLanguage(val code: String, val labelKey: String, val flag: String) {
    English("en", "langEnglish", "🇺🇸"),
    ChineseSimplified("zh", "langChinese", "🇨🇳"),
    ChineseTraditional("zh-TW", "langChineseTw", "🇭🇰"),
    Korean("ko", "langKorean", "🇰🇷"),
    Japanese("ja", "langJapanese", "🇯🇵"),
    Vietnamese("vi", "langVietnamese", "🇻🇳"),
    Persian("fa", "langPersian", "🇮🇷");

    companion object {
        fun fromCode(code: String): AppLanguage =
            entries.find { it.code == code } ?: ChineseSimplified
    }
}

data class UserPreferences(
    val themeMode: ThemeMode = ThemeMode.System,
    val accentColor: AccentColor = AccentColor.Default,
    val language: AppLanguage = AppLanguage.ChineseSimplified
) {
    fun primaryColor(): Color = Color(accentColor.color)
}
