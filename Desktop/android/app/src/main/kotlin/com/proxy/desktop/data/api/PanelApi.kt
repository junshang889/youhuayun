package com.proxy.desktop.data.api

import com.proxy.desktop.data.models.CheckoutResult
import com.proxy.desktop.data.models.CouponResult
import com.proxy.desktop.data.models.InviteCode
import com.proxy.desktop.data.models.InviteData
import com.proxy.desktop.data.models.GuestConfig
import com.proxy.desktop.data.models.LoginResult
import com.proxy.desktop.data.models.Order
import com.proxy.desktop.data.models.PaymentMethod
import com.proxy.desktop.data.models.Plan
import com.proxy.desktop.data.models.UserCommConfig
import com.proxy.desktop.data.models.UserInfo
import com.proxy.desktop.data.models.UserNotice
import com.proxy.desktop.data.models.UserSubscribe
import com.proxy.desktop.util.parseCheckoutResult
import okhttp3.FormBody
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

/** 对齐 Desktop/src/main/services/panel-api.ts */
class PanelApi(
    baseUrl: String,
    private val panelType: String = "v2board"
) {
    val baseUrl: String = normalizeApiUrl(baseUrl)
    private val origin: String = runCatching {
        baseUrl.toHttpUrlOrNull()?.let { "${it.scheme}://${it.host}" }
    }.getOrNull() ?: baseUrl
    private val client: OkHttpClient = HttpClientFactory.createFast()
    private var authData: String? = null

    fun setAuthData(value: String?) {
        authData = value?.trim()?.takeIf { it.isNotEmpty() }
    }

    suspend fun login(email: String, password: String): LoginResult {
        val body = JSONObject().apply {
            put("email", email)
            put("password", password)
        }
        val json = post("/passport/auth/login", body)
        val data = json.getJSONObject("data")
        val auth = data.optString("auth_data", data.optString("token", ""))
        if (auth.isBlank()) throw IllegalStateException(json.optString("message", "登录失败"))
        authData = auth
        return LoginResult(
            authData = auth,
            token = data.optString("token", auth)
        )
    }

    suspend fun getGuestConfig(): GuestConfig {
        val json = get("/guest/comm/config")
        val data = json.optJSONObject("data") ?: JSONObject()
        return GuestConfig.fromJson(data)
    }

    suspend fun sendEmailVerify(email: String, isForgetPassword: Boolean = false) {
        val body = if (panelType == "xboard") {
            JSONObject().apply {
                put("email", email)
                put("isForgetPassword", if (isForgetPassword) 1 else 0)
            }
        } else {
            JSONObject().apply {
                put("email", email)
                put("isForgetPassword", isForgetPassword)
            }
        }
        post("/passport/comm/sendEmailVerify", body)
    }

    suspend fun register(
        email: String,
        password: String,
        inviteCode: String? = null,
        emailCode: String? = null
    ): LoginResult {
        val body = JSONObject().apply {
            put("email", email)
            put("password", password)
            inviteCode?.trim()?.takeIf { it.isNotEmpty() }?.let { put("invite_code", it) }
            emailCode?.trim()?.takeIf { it.isNotEmpty() }?.let { put("email_code", it) }
        }
        val json = post("/passport/auth/register", body)
        val data = json.optJSONObject("data")
            ?: throw IllegalStateException(json.optString("message", "注册失败"))
        val auth = data.optString("auth_data", data.optString("token", ""))
        if (auth.isBlank()) throw IllegalStateException(json.optString("message", "注册失败"))
        authData = auth
        return LoginResult(
            authData = auth,
            token = data.optString("token", auth)
        )
    }

    suspend fun getUserInfo(): UserInfo {
        val json = get("/user/info")
        val data = json.optJSONObject("data") ?: JSONObject()
        return UserInfo(
            email = data.optString("email").takeIf { it.isNotBlank() },
            balance = jsonLong(data, "balance"),
            commissionBalance = jsonLong(data, "commission_balance")
        )
    }

    suspend fun getSubscribe(): UserSubscribe {
        val json = get("/user/getSubscribe")
        val data = json.getJSONObject("data")
        val plan = data.optJSONObject("plan")
        return UserSubscribe(
            planId = data.optInt("plan_id").takeIf { data.has("plan_id") },
            expiredAt = data.optLong("expired_at").takeIf { data.has("expired_at") },
            upload = data.optLong("u").takeIf { data.has("u") },
            download = data.optLong("d").takeIf { data.has("d") },
            transferEnable = data.optLong("transfer_enable").takeIf { data.has("transfer_enable") },
            subscribeUrl = data.optString("subscribe_url").takeIf { it.isNotBlank() },
            email = data.optString("email").takeIf { it.isNotBlank() },
            planName = plan?.optString("name")?.takeIf { it.isNotBlank() }
        )
    }

    suspend fun fetchPlans(): List<Plan> {
        val json = get("/user/plan/fetch")
        val list = json.optJSONArray("data") ?: return emptyList()
        return (0 until list.length())
            .mapNotNull { i -> list.optJSONObject(i)?.let(::mapPlan) }
            .filter { it.show != 0 && it.name.isNotBlank() }
            .sortedBy { it.sort ?: 0 }
    }

    suspend fun verifyCoupon(code: String, planId: Int): CouponResult {
        val body = JSONObject().apply {
            put("code", code)
            put("plan_id", planId)
        }
        val json = post("/user/coupon/check", body)
        val data = json.optJSONObject("data") ?: JSONObject()
        return CouponResult(
            id = data.optInt("id").takeIf { data.has("id") },
            name = data.optString("name").takeIf { it.isNotBlank() },
            type = data.optInt("type").takeIf { data.has("type") },
            value = data.optInt("value").takeIf { data.has("value") }
        )
    }

    suspend fun saveOrder(period: String, planId: Int, couponCode: String? = null): String {
        val body = JSONObject().apply {
            put("period", period)
            put("plan_id", planId)
            couponCode?.trim()?.takeIf { it.isNotEmpty() }?.let { put("coupon_code", it) }
        }
        val json = post("/user/order/save", body)
        val tradeNo = json.opt("data")?.toString()?.trim().orEmpty()
        if (tradeNo.isBlank()) throw IllegalStateException(json.optString("message", "创建订单失败"))
        return tradeNo
    }

    suspend fun getOrderDetail(tradeNo: String): Order {
        val json = get("/user/order/detail", mapOf("trade_no" to tradeNo))
        val data = json.optJSONObject("data")
            ?: throw IllegalStateException(json.optString("message", "订单不存在"))
        return mapOrder(data)
    }

    suspend fun fetchOrders(): List<Order> {
        val json = get("/user/order/fetch")
        val list = json.optJSONArray("data") ?: return emptyList()
        return (0 until list.length())
            .mapNotNull { i -> list.optJSONObject(i)?.let(::mapOrder) }
            .sortedByDescending { it.createdAt }
    }

    suspend fun getPaymentMethods(): List<PaymentMethod> {
        val json = get("/user/order/getPaymentMethod")
        val list = json.optJSONArray("data") ?: return emptyList()
        return (0 until list.length()).mapNotNull { i ->
            val raw = list.optJSONObject(i) ?: return@mapNotNull null
            PaymentMethod(
                id = raw.optInt("id"),
                name = raw.optString("name"),
                payment = raw.optString("payment", raw.optString("name")),
                icon = raw.optString("icon").takeIf { it.isNotBlank() },
                handlingFeeFixed = raw.optInt("handling_fee_fixed").takeIf { raw.has("handling_fee_fixed") },
                handlingFeePercent = raw.optInt("handling_fee_percent").takeIf { raw.has("handling_fee_percent") }
            )
        }
    }

    suspend fun checkoutOrder(tradeNo: String, method: String): CheckoutResult {
        val body = JSONObject().apply {
            put("trade_no", tradeNo)
            put("method", method)
        }
        val extraHeaders = mutableMapOf<String, String>()
        if (panelType == "v2board") extraHeaders["Origin"] = origin
        val json = post("/user/order/checkout", body, extraHeaders)
        return parseCheckoutResult(json.opt("data") ?: json)
    }

    suspend fun checkOrderStatus(tradeNo: String): Int {
        val json = get("/user/order/check", mapOf("trade_no" to tradeNo))
        return json.optInt("data", 0)
    }

    suspend fun cancelOrder(tradeNo: String) {
        if (panelType == "v2board") {
            val form = FormBody.Builder().add("trade_no", tradeNo).build()
            requestRaw("POST", "/user/order/cancel", form, mapOf("Content-Type" to "application/x-www-form-urlencoded"))
        } else {
            post("/user/order/cancel", JSONObject().put("trade_no", tradeNo))
        }
    }

    suspend fun getUserCommConfig(): UserCommConfig {
        val json = get("/user/comm/config")
        val data = json.optJSONObject("data") ?: JSONObject()
        val methods = data.optJSONArray("withdraw_methods")?.let { arr ->
            (0 until arr.length()).mapNotNull { i -> arr.optString(i).takeIf { it.isNotBlank() } }
        }.orEmpty()
        return UserCommConfig(
            withdrawMethods = methods,
            currency = data.optString("currency", "CNY"),
            currencySymbol = data.optString("currency_symbol", "¥"),
            withdrawClose = data.optBoolean("withdraw_close") || data.optInt("withdraw_close") == 1
        )
    }

    suspend fun fetchInviteCodes(): InviteData {
        val json = get("/user/invite/fetch")
        val raw = json.opt("data") ?: return InviteData()
        var codesRaw = JSONArray()
        var statRaw = JSONArray()
        when (raw) {
            is JSONArray -> codesRaw = raw
            is JSONObject -> {
                when {
                    raw.optJSONArray("codes") != null -> codesRaw = raw.getJSONArray("codes")
                    raw.optJSONArray("list") != null -> codesRaw = raw.getJSONArray("list")
                }
                when {
                    raw.optJSONArray("stat") != null -> statRaw = raw.getJSONArray("stat")
                    raw.optJSONArray("stats") != null -> statRaw = raw.getJSONArray("stats")
                }
            }
        }
        val codes = (0 until codesRaw.length()).mapNotNull { i ->
            val c = codesRaw.optJSONObject(i) ?: return@mapNotNull null
            val codeStr = c.optString("code").trim()
            if (codeStr.isEmpty()) return@mapNotNull null
            val id = jsonInt(c, "id") ?: codeStr.hashCode().let { if (it < 0) -it else it }
            InviteCode(
                id = id,
                code = codeStr,
                status = c.optInt("status"),
                pv = c.optInt("pv"),
                createdAt = c.optLong("created_at")
            )
        }
        fun statNum(index: Int): Double {
            if (index >= statRaw.length()) return 0.0
            val v = statRaw.opt(index)
            return when (v) {
                is Number -> v.toDouble()
                is String -> v.toDoubleOrNull() ?: 0.0
                else -> 0.0
            }
        }
        return InviteData(
            codes = codes,
            totalInvites = statNum(0).toInt(),
            totalEarned = statNum(1) / 100.0,
            confirmingCommission = statNum(2) / 100.0,
            commissionRate = statNum(3).toInt(),
            availableCommission = statNum(4) / 100.0
        )
    }

    suspend fun generateInviteCode() {
        try {
            val json = get("/user/invite/save")
            if (json.opt("data") == false) throw IllegalStateException("生成邀请码失败")
        } catch (_: Exception) {
            val json = post("/user/invite/save", JSONObject())
            if (json.opt("data") == false) throw IllegalStateException("生成邀请码失败")
        }
    }

    suspend fun getNotices(): List<UserNotice> {
        val json = get("/user/notice/fetch")
        val list = json.optJSONArray("data") ?: return emptyList()
        return (0 until list.length()).mapNotNull { i ->
            val raw = list.optJSONObject(i) ?: return@mapNotNull null
            val tagsArr = raw.optJSONArray("tags")
            val tags = if (tagsArr != null) {
                (0 until tagsArr.length()).mapNotNull { j -> tagsArr.optString(j).takeIf { it.isNotBlank() } }
            } else emptyList()
            UserNotice(
                id = raw.optInt("id"),
                title = raw.optString("title"),
                content = raw.optString("content"),
                show = raw.optInt("show", 1),
                imgUrl = raw.optString("img_url").takeIf { it.isNotBlank() },
                tags = tags,
                createdAt = raw.optLong("created_at"),
                updatedAt = raw.optLong("updated_at")
            )
        }
    }

    private fun get(path: String, params: Map<String, String> = emptyMap()): JSONObject =
        request("GET", path, null, emptyMap(), params)

    private fun post(
        path: String,
        body: JSONObject,
        extraHeaders: Map<String, String> = emptyMap()
    ): JSONObject = request("POST", path, body, extraHeaders)

    private fun request(
        method: String,
        path: String,
        body: JSONObject?,
        extraHeaders: Map<String, String> = emptyMap(),
        queryParams: Map<String, String> = emptyMap()
    ): JSONObject {
        val urlBuilder = "$baseUrl$path".toHttpUrlOrNull()?.newBuilder()
            ?: throw IllegalStateException("无效 API 地址")
        queryParams.forEach { (k, v) -> urlBuilder.addQueryParameter(k, v) }
        val builder = Request.Builder().url(urlBuilder.build())
            .header("Accept", "application/json")
            .header("User-Agent", "ProxyDesktop-Android")
        authData?.let { builder.header("Authorization", it) }
        extraHeaders.forEach { (k, v) -> builder.header(k, v) }

        if (method == "POST" && body != null) {
            if (!extraHeaders.containsKey("Content-Type")) {
                builder.header("Content-Type", "application/json")
            }
            builder.post(body.toString().toRequestBody("application/json".toMediaType()))
        } else {
            builder.get()
        }
        return execute(builder.build())
    }

    private fun requestRaw(
        method: String,
        path: String,
        body: okhttp3.RequestBody,
        extraHeaders: Map<String, String>
    ): JSONObject {
        val builder = Request.Builder().url("$baseUrl$path")
            .header("Accept", "application/json")
            .header("User-Agent", "ProxyDesktop-Android")
        authData?.let { builder.header("Authorization", it) }
        extraHeaders.forEach { (k, v) -> builder.header(k, v) }
        builder.method(method, body)
        return execute(builder.build())
    }

    private fun execute(request: Request): JSONObject {
        try {
            client.newCall(request).execute().use { response ->
                val text = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    val msg = runCatching { JSONObject(text).optString("message") }.getOrNull()
                    throw IllegalStateException(msg?.takeIf { it.isNotBlank() } ?: "请求失败 HTTP ${response.code}")
                }
                val json = JSONObject(text)
                if (json.optInt("ret", 1) != 1 && !json.has("data")) {
                    throw IllegalStateException(json.optString("message", "面板返回错误"))
                }
                return json
            }
        } catch (e: Exception) {
            if (e is IllegalStateException) throw e
            throw IllegalStateException(NetworkErrors.toUserMessage(e), e)
        }
    }

    private fun mapPlan(raw: JSONObject): Plan = Plan(
        id = raw.optInt("id"),
        groupId = raw.optInt("group_id"),
        transferEnable = raw.optInt("transfer_enable"),
        name = raw.optString("name"),
        show = raw.optInt("show", 1),
        sort = raw.optInt("sort").takeIf { raw.has("sort") },
        renew = raw.optInt("renew"),
        content = raw.optString("content"),
        monthPrice = jsonInt(raw, "month_price"),
        quarterPrice = jsonInt(raw, "quarter_price"),
        halfYearPrice = jsonInt(raw, "half_year_price"),
        yearPrice = jsonInt(raw, "year_price"),
        twoYearPrice = jsonInt(raw, "two_year_price"),
        threeYearPrice = jsonInt(raw, "three_year_price"),
        onetimePrice = jsonInt(raw, "onetime_price"),
        resetPrice = jsonInt(raw, "reset_price"),
        resetTrafficMethod = jsonInt(raw, "reset_traffic_method"),
        capacityLimit = jsonInt(raw, "capacity_limit"),
        speedLimit = jsonInt(raw, "speed_limit"),
        deviceLimit = jsonInt(raw, "device_limit")
    )

    private fun mapOrder(raw: JSONObject): Order {
        val planRaw = raw.optJSONObject("plan")
        val actual = jsonInt(raw, "actual_amount")
            ?: jsonInt(raw, "actualAmount")
            ?: jsonInt(raw, "pay_amount")
            ?: jsonInt(raw, "payAmount")
        val total = jsonInt(raw, "total_amount")
            ?: jsonInt(raw, "totalAmount")
            ?: jsonInt(raw, "amount")
        return Order(
            tradeNo = raw.optString("trade_no", raw.optString("tradeNo")),
            status = raw.optInt("status"),
            actualAmount = actual ?: total,
            totalAmount = total ?: actual,
            balanceAmount = jsonInt(raw, "balance_amount") ?: jsonInt(raw, "balanceAmount"),
            createdAt = raw.optLong("created_at", raw.optLong("createdAt")),
            updatedAt = raw.optLong("updated_at").takeIf { raw.has("updated_at") || raw.has("updatedAt") },
            planId = jsonInt(raw, "plan_id") ?: jsonInt(raw, "planId"),
            type = jsonInt(raw, "type"),
            period = raw.optString("period").takeIf { it.isNotBlank() },
            plan = planRaw?.let(::mapPlan)
        )
    }

    private fun jsonInt(obj: JSONObject, key: String): Int? {
        if (!obj.has(key)) return null
        val v = obj.opt(key) ?: return null
        return when (v) {
            is Number -> v.toInt()
            is String -> v.replace(",", "").trim().toIntOrNull()
            else -> null
        }
    }

    private fun jsonLong(obj: JSONObject, key: String): Long? {
        if (!obj.has(key)) return null
        val v = obj.opt(key) ?: return null
        return when (v) {
            is Number -> v.toLong()
            is String -> v.replace(",", "").trim().toLongOrNull()
            else -> null
        }
    }
}
