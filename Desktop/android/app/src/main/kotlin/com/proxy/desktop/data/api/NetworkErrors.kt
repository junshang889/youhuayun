package com.proxy.desktop.data.api

import java.io.IOException
import java.net.ConnectException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

object NetworkErrors {
    fun toUserMessage(err: Throwable): String {
        val raw = err.message.orEmpty()
        return when {
            err is SocketTimeoutException || raw.contains("timeout", ignoreCase = true) ->
                "连接面板超时，请检查网络或在下方填写可用的面板 API"
            err is ConnectException || raw.contains("failed to connect", ignoreCase = true) ||
                raw.contains("ECONNREFUSED", ignoreCase = true) ->
                "无法连接面板服务器，当前 API 可能不可用，请尝试填写其他 API 地址"
            err is UnknownHostException || raw.contains("Unable to resolve host", ignoreCase = true) ->
                "无法解析面板域名，请检查网络或填写正确的 API 地址"
            err is IOException -> "网络错误：${raw.ifBlank { "请检查网络连接" }}"
            raw.isNotBlank() -> raw
            else -> "请求失败，请稍后重试"
        }
    }

    fun isRetryableNetworkError(err: Throwable): Boolean {
        if (err is IOException) return true
        val raw = err.message.orEmpty()
        return raw.contains("timeout", ignoreCase = true) ||
            raw.contains("failed to connect", ignoreCase = true) ||
            raw.contains("ECONNREFUSED", ignoreCase = true) ||
            raw.contains("Unable to resolve host", ignoreCase = true)
    }
}
