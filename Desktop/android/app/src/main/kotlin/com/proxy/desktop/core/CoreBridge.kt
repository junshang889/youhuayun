package com.proxy.desktop.core

import com.google.gson.Gson
import com.google.gson.JsonObject
import java.util.UUID
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.coroutines.suspendCoroutine

/** 对齐 Desktop/src/main/services/core-service.ts 与 Flutter CoreInterface */
enum class ActionMethod(val value: String) {
    INIT_CLASH("initClash"),
    SETUP_CONFIG("setupConfig"),
    GET_PROXIES("getProxies"),
    CHANGE_PROXY("changeProxy"),
    ASYNC_TEST_DELAY("asyncTestDelay"),
    START_LISTENER("startListener"),
    STOP_LISTENER("stopListener"),
    GET_TRAFFIC("getTraffic"),
    SHUTDOWN("shutdown")
}

data class CoreAction(
    val id: String,
    val method: String,
    val data: Any? = null
)

/** 对齐 Desktop CoreService.invoke — Android 走 libclash invokeAction */
class CoreBridge(
    private val invokeRaw: suspend (String) -> String?
) {
    private val gson = Gson()

    suspend fun <T> invoke(method: ActionMethod, data: Any? = null): T? {
        val raw = invokePayload(method, data) ?: return null
        return parseData(raw) as? T
    }

    suspend fun invokeString(method: ActionMethod, data: Any? = null): String? {
        val raw = invokePayload(method, data) ?: return null
        return parseData(raw)
    }

    private suspend fun invokePayload(method: ActionMethod, data: Any? = null): String? {
        // Go Core 期望 data 为 JSON 字符串，而非嵌套对象（与 Flutter json.encode 一致）
        val encodedData: Any? = when (data) {
            null -> null
            is String -> data
            is Boolean, is Number -> data
            else -> gson.toJson(data)
        }
        val payload = gson.toJson(
            CoreAction(
                id = "${method.value}#${UUID.randomUUID()}",
                method = method.value,
                data = encodedData
            )
        )
        return invokeRaw(payload)
    }

    private fun parseData(raw: String): String? {
        return try {
            val json = gson.fromJson(raw, JsonObject::class.java)
            if (json.has("data") && !json.get("data").isJsonNull) {
                val el = json.get("data")
                if (el.isJsonPrimitive) el.asString else el.toString()
            } else raw
        } catch (_: Exception) {
            raw
        }
    }
}

suspend fun <T> suspendCallback(block: (onResult: (T) -> Unit, onError: (Throwable) -> Unit) -> Unit): T =
    suspendCoroutine { cont ->
        block(
            { cont.resume(it) },
            { cont.resumeWithException(it) }
        )
    }
