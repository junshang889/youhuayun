package com.proxy.desktop.util

data class RegionInfo(
    val code: String,
    val flag: String,
    val x: Float,
    val y: Float
)

private data class RegionRule(
    val pattern: Regex,
    val code: String,
    val flag: String,
    val x: Float,
    val y: Float
)

private val REGIONS = listOf(
    RegionRule(Regex("美|us|美国|洛杉|纽约|芝加哥|西雅图|硅谷|凤凰城", RegexOption.IGNORE_CASE), "USA", "🇺🇸", 22f, 44f),
    RegionRule(Regex("英|uk|伦敦|英国", RegexOption.IGNORE_CASE), "UK", "🇬🇧", 48f, 36f),
    RegionRule(Regex("德|germany|法兰克福", RegexOption.IGNORE_CASE), "DE", "🇩🇪", 52f, 38f),
    RegionRule(Regex("法|france|巴黎", RegexOption.IGNORE_CASE), "FR", "🇫🇷", 49f, 40f),
    RegionRule(Regex("日|jp|japan|东京|大阪", RegexOption.IGNORE_CASE), "JP", "🇯🇵", 86f, 42f),
    RegionRule(Regex("韩|kr|korea|首尔", RegexOption.IGNORE_CASE), "KR", "🇰🇷", 84f, 40f),
    RegionRule(Regex("港|hk|香港", RegexOption.IGNORE_CASE), "HK", "🇭🇰", 81f, 47f),
    RegionRule(Regex("台|tw|台湾|台北", RegexOption.IGNORE_CASE), "TW", "🇹🇼", 83f, 46f),
    RegionRule(Regex("新加坡|sg|singapore", RegexOption.IGNORE_CASE), "SG", "🇸🇬", 78f, 54f),
    RegionRule(Regex("澳|au|悉尼|墨尔本", RegexOption.IGNORE_CASE), "AU", "🇦🇺", 88f, 68f),
    RegionRule(Regex("加|ca|加拿大|多伦多|温哥华", RegexOption.IGNORE_CASE), "CA", "🇨🇦", 18f, 38f),
    RegionRule(Regex("俄|ru|russia", RegexOption.IGNORE_CASE), "RU", "🇷🇺", 68f, 32f),
    RegionRule(Regex("印度|in|india|孟买", RegexOption.IGNORE_CASE), "IN", "🇮🇳", 72f, 50f),
    RegionRule(Regex("泰|th|曼谷", RegexOption.IGNORE_CASE), "TH", "🇹🇭", 77f, 52f),
    RegionRule(Regex("越|vn|越南", RegexOption.IGNORE_CASE), "VN", "🇻🇳", 79f, 51f),
    RegionRule(Regex("迪拜|uae|阿联酋", RegexOption.IGNORE_CASE), "AE", "🇦🇪", 62f, 48f),
    RegionRule(Regex("巴西|br|brazil", RegexOption.IGNORE_CASE), "BR", "🇧🇷", 32f, 62f)
)

fun regionFromNode(name: String): RegionInfo {
    for (rule in REGIONS) {
        if (rule.pattern.containsMatchIn(name)) {
            return RegionInfo(rule.code, rule.flag, rule.x, rule.y)
        }
    }
    return RegionInfo("GLB", "🌐", 50f, 45f)
}

fun flagEmoji(nodeName: String): String = regionFromNode(nodeName).flag

/** 从节点名提取简短地区标签，如「香港 01」→「香港」 */
fun shortNodeRegionLabel(nodeName: String): String {
    val trimmed = nodeName.trim()
    if (trimmed.isEmpty()) return "自动选择"
    val region = REGIONS.firstOrNull { it.pattern.containsMatchIn(trimmed) }
    if (region != null) {
        return when (region.code) {
            "HK" -> "香港"
            "TW" -> "台湾"
            "JP" -> "日本"
            "KR" -> "韩国"
            "SG" -> "新加坡"
            "US", "USA" -> "美国"
            "UK" -> "英国"
            "DE" -> "德国"
            "FR" -> "法国"
            "AU" -> "澳大利亚"
            "CA" -> "加拿大"
            else -> trimmed.take(8)
        }
    }
    return trimmed.take(12)
}
