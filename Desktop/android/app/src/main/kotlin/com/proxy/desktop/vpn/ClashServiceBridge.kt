package com.proxy.desktop.vpn

import com.follow.clash.common.ServiceDelegate
import com.follow.clash.common.formatString
import com.follow.clash.common.intent
import com.follow.clash.service.IAckInterface
import com.follow.clash.service.ICallbackInterface
import com.follow.clash.service.IResultInterface
import com.follow.clash.service.IRemoteInterface
import com.follow.clash.service.RemoteService
import com.follow.clash.service.models.NotificationParams
import com.follow.clash.service.models.VpnOptions
import com.proxy.desktop.util.AppLog
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeout
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** 对齐 Clients/android/app/.../Service.kt — 绑定 RemoteService 与 Core */
object ClashServiceBridge {
    private const val SERVICE_TIMEOUT_MS = 30_000L
    private const val CORE_INVOKE_TIMEOUT_MS = 120_000L
    private const val VPN_START_TIMEOUT_MS = 60_000L

    private val delegate by lazy {
        ServiceDelegate(
            RemoteService::class.intent,
            ::onDisconnected
        ) { IRemoteInterface.Stub.asInterface(it) }
    }

    private var disconnectedHandler: ((String) -> Unit)? = null

    private fun onDisconnected(message: String) {
        AppLog.e("RemoteService", "disconnected: $message")
        disconnectedHandler?.invoke(message)
    }

    fun bind() = delegate.bind()

    fun unbind() = delegate.unbind()

    fun onDisconnected(handler: ((String) -> Unit)?) {
        disconnectedHandler = handler
    }

    suspend fun invokeAction(data: String): String? = withTimeout(CORE_INVOKE_TIMEOUT_MS) {
        suspendCancellableCoroutine { cont ->
            CoroutineScope(Dispatchers.IO).launch {
                try {
                    delegate.useService(timeoutMillis = SERVICE_TIMEOUT_MS) { remote ->
                        remote.invokeAction(data, object : ICallbackInterface.Stub() {
                            override fun onResult(
                                result: ByteArray?,
                                isSuccess: Boolean,
                                ack: IAckInterface?
                            ) {
                                runCatching { ack?.onAck() }
                                if (!cont.isActive) return
                                val text = listOfNotNull(result).formatString()
                                if (isSuccess) {
                                    cont.resume(text.ifBlank { null })
                                } else {
                                    cont.resumeWithException(
                                        IllegalStateException(text.ifBlank { "Core 返回失败" })
                                    )
                                }
                            }
                        })
                    }.onFailure { err ->
                        if (cont.isActive) cont.resumeWithException(err)
                    }
                } catch (e: Exception) {
                    if (cont.isActive) cont.resumeWithException(e)
                }
            }
        }
    }

    suspend fun startVpn(options: VpnOptions, runTime: Long = 0L): Long = withTimeout(VPN_START_TIMEOUT_MS) {
        AppLog.d("startVpn", "port=${options.port}")
        delegate.useService(timeoutMillis = SERVICE_TIMEOUT_MS) { remote ->
            awaitResult { cb -> remote.startService(options, runTime, cb) }
        }.getOrElse { err ->
            AppLog.e("startVpn", err)
            throw err
        }
    }

    suspend fun stopVpn(): Long {
        return delegate.useService(timeoutMillis = SERVICE_TIMEOUT_MS) { remote ->
            awaitResult { cb -> remote.stopService(cb) }
        }.getOrNull() ?: 0L
    }

    suspend fun getRunTime(): Long {
        return delegate.useService(timeoutMillis = SERVICE_TIMEOUT_MS) { it.runTime }.getOrNull() ?: 0L
    }

    suspend fun updateNotification(title: String) {
        delegate.useService(timeoutMillis = SERVICE_TIMEOUT_MS) {
            it.updateNotificationParams(
                NotificationParams(
                    title = title,
                    stopText = "停止",
                    onlyStatisticsProxy = true
                )
            )
        }
    }

    private suspend fun awaitResult(block: (IResultInterface) -> Unit): Long =
        withTimeout(VPN_START_TIMEOUT_MS) {
            suspendCancellableCoroutine { cont ->
                val callback = object : IResultInterface.Stub() {
                    override fun onResult(time: Long) {
                        if (cont.isActive) cont.resume(time)
                    }
                }
                try {
                    block(callback)
                } catch (e: Exception) {
                    if (cont.isActive) cont.resumeWithException(e)
                }
            }
        }
}
