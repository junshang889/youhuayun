package com.proxy.desktop.util

import com.proxy.desktop.data.models.CheckoutResult
import com.proxy.desktop.data.models.Order
import com.proxy.desktop.data.models.Plan
import com.proxy.desktop.data.models.PlanPeriodOption
import org.json.JSONObject

val PERIOD_LABELS = mapOf(
    "month_price" to "月付",
    "quarter_price" to "季付",
    "half_year_price" to "半年付",
    "year_price" to "年付",
    "two_year_price" to "两年付",
    "three_year_price" to "三年付",
    "onetime_price" to "一次性",
    "reset_price" to "重置流量"
)

private val DISPLAY_PERIOD_ORDER = listOf(
    "month_price",
    "quarter_price",
    "half_year_price",
    "year_price",
    "two_year_price",
    "three_year_price",
    "onetime_price"
)

fun formatCents(cents: Int): String = "¥${"%.2f".format(cents / 100.0)}"

fun formatCents(cents: Long?): String? = cents?.toInt()?.let { formatCents(it) }

fun planDisplayPrice(plan: Plan): PlanPeriodOption? {
    for (key in DISPLAY_PERIOD_ORDER) {
        val price = planPriceByKey(plan, key) ?: continue
        if (price > 0) return PlanPeriodOption(key, PERIOD_LABELS[key] ?: key, price)
    }
    return null
}

fun planPurchasePeriods(plan: Plan): List<PlanPeriodOption> {
    val keys = DISPLAY_PERIOD_ORDER + "reset_price"
    return keys.mapNotNull { key ->
        val price = planPriceByKey(plan, key) ?: return@mapNotNull null
        if (price <= 0) return@mapNotNull null
        PlanPeriodOption(key, PERIOD_LABELS[key] ?: key, price)
    }
}

fun planPeriodsForPurchase(plan: Plan, fixedPeriod: String?): List<PlanPeriodOption> {
    val all = planPurchasePeriods(plan)
    if (fixedPeriod.isNullOrBlank()) return all
    return all.filter { it.key == fixedPeriod }
}

fun planPriceByKey(plan: Plan, key: String): Int? = when (key) {
    "month_price" -> plan.monthPrice
    "quarter_price" -> plan.quarterPrice
    "half_year_price" -> plan.halfYearPrice
    "year_price" -> plan.yearPrice
    "two_year_price" -> plan.twoYearPrice
    "three_year_price" -> plan.threeYearPrice
    "onetime_price" -> plan.onetimePrice
    "reset_price" -> plan.resetPrice
    else -> null
}

fun orderStatusText(status: Int): String = when (status) {
    0 -> "待支付"
    1 -> "开通中"
    2 -> "已取消"
    3 -> "已完成"
    4 -> "已折抵"
    else -> "状态 $status"
}

fun formatOrderAmount(order: Order): String {
    val cents = order.actualAmount ?: order.totalAmount
    return if (cents != null && cents >= 0) formatCents(cents) else "—"
}

fun parsePlanContent(content: String): List<String> {
    val raw = content.trim()
    if (raw.isEmpty()) return emptyList()
    runCatching {
        val arr = org.json.JSONArray(raw)
        return (0 until arr.length()).mapNotNull { i ->
            cleanFeatureLine(stripTags(arr.optString(i)))
        }
    }
    val liItems = Regex("<li[^>]*>([\\s\\S]*?)</li>", RegexOption.IGNORE_CASE).findAll(raw)
    if (liItems.any()) {
        return liItems.mapNotNull { cleanFeatureLine(stripTags(it.groupValues[1])) }.toList()
    }
    val normalized = raw
        .replace(Regex("<br\\s*/?>", RegexOption.IGNORE_CASE), "\n")
        .replace(Regex("</p>", RegexOption.IGNORE_CASE), "\n")
        .replace(Regex("</div>", RegexOption.IGNORE_CASE), "\n")
        .replace(Regex("<[^>]+>"), " ")
    return decodeHtmlEntities(normalized)
        .split(Regex("\n|•"))
        .map { cleanFeatureLine(it) }
        .filterNotNull()
}

private fun cleanFeatureLine(text: String): String? {
    val line = decodeHtmlEntities(text)
        .replace('\u00A0', ' ')
        .replace(Regex("\\s+"), " ")
        .trim()
        .trimStart('•', '·', '-', ' ')
    return line.takeIf { it.isNotEmpty() && it != "✓" }
}

private fun stripTags(html: String): String =
    decodeHtmlEntities(html.replace(Regex("<[^>]+>"), " "))
        .replace('\u00A0', ' ')
        .replace(Regex("\\s+"), " ")
        .trim()

private fun decodeHtmlEntities(text: String): String {
    var result = text
        .replace("&nbsp;", " ", ignoreCase = true)
        .replace("&amp;", "&", ignoreCase = true)
        .replace("&lt;", "<", ignoreCase = true)
        .replace("&gt;", ">", ignoreCase = true)
        .replace("&quot;", "\"", ignoreCase = true)
        .replace("&#160;", " ", ignoreCase = true)
    result = Regex("&#(\\d+);").replace(result) { m ->
        m.groupValues[1].toIntOrNull()?.takeIf { it in 0..0x10FFFF }?.toChar()?.toString() ?: m.value
    }
    result = Regex("&#x([0-9a-f]+);", RegexOption.IGNORE_CASE).replace(result) { m ->
        m.groupValues[1].toIntOrNull(16)?.takeIf { it in 0..0x10FFFF }?.toChar()?.toString() ?: m.value
    }
    return result
}

fun parseCheckoutResult(raw: Any?): CheckoutResult {
    if (raw == true) return CheckoutResult(isSuccess = true)
    if (raw is String) {
        val v = raw.trim()
        if (v.isEmpty()) return CheckoutResult()
        if (v.startsWith("http")) return CheckoutResult(paymentUrl = v)
        return CheckoutResult(qrCode = v)
    }
    if (raw !is JSONObject) return CheckoutResult()
    val type = raw.opt("type")?.toString()?.toIntOrNull()
    if (type == -1 || raw.optBoolean("success") || raw.opt("data") == true) {
        return CheckoutResult(isSuccess = true)
    }
    if (type == 0) {
        extractQr(raw)?.let { return CheckoutResult(qrCode = it) }
    }
    extractPaymentUrl(raw)?.let { return CheckoutResult(paymentUrl = it) }
    extractQr(raw)?.let { return CheckoutResult(qrCode = it) }
    return CheckoutResult()
}

private val PAYMENT_URL_KEYS = listOf("url", "payment_url", "checkout_url", "pay_url", "link", "redirect", "redirect_url")
private val QR_KEYS = listOf("qrcode", "qr_code", "qrCode", "code_url", "codeUrl", "payment_code", "pay_qrcode")

private fun extractPaymentUrl(value: Any?, depth: Int = 0): String? {
    if (depth > 3) return null
    if (value is String) return value.trim().takeIf { it.isNotEmpty() }
    if (value !is JSONObject) return null
    for (key in PAYMENT_URL_KEYS) {
        value.optString(key).trim().takeIf { it.isNotEmpty() }?.let { return it }
    }
    return extractPaymentUrl(value.opt("data"), depth + 1)
}

private fun extractQr(value: Any?, depth: Int = 0): String? {
    if (depth > 3) return null
    if (value is String) return value.trim().takeIf { it.isNotEmpty() }
    if (value !is JSONObject) return null
    for (key in QR_KEYS) {
        value.optString(key).trim().takeIf { it.isNotEmpty() }?.let { return it }
    }
    for (key in PAYMENT_URL_KEYS) {
        value.optString(key).trim().takeIf { it.isNotEmpty() }?.let { return it }
    }
    return extractQr(value.opt("data"), depth + 1)
}
