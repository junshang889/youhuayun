package com.follow.clash.service

import android.app.Service
import android.content.Intent
import android.os.IBinder
import com.follow.clash.common.GlobalState
import com.follow.clash.common.chunkedForAidl
import com.follow.clash.common.intent
import com.follow.clash.core.Core
import com.follow.clash.service.models.NotificationParams
import com.follow.clash.service.models.VpnOptions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlin.coroutines.resume

class RemoteService : Service(), CoroutineScope by CoroutineScope(SupervisorJob() + Dispatchers.Default) {
    private val runLock = Mutex()

    private val stub = object : IRemoteInterface.Stub() {
        override fun invokeAction(data: String, callback: ICallbackInterface) {
            Core.invokeMethod(data) { result ->
                launch {
                    runCatching {
                        val chunks = result.orEmpty().chunkedForAidl()
                        for ((index, chunk) in chunks.withIndex()) {
                            suspendCancellableCoroutine { cont ->
                                callback.onResult(
                                    chunk,
                                    index == chunks.lastIndex,
                                    object : IAckInterface.Stub() {
                                        override fun onAck() {
                                            if (cont.isActive) cont.resume(Unit)
                                        }
                                    },
                                )
                            }
                        }
                    }.onFailure { err ->
                        GlobalState.log("invokeAction failed: $err")
                        callback.onResult(
                            err.message.orEmpty().toByteArray(),
                            false,
                            object : IAckInterface.Stub() {
                                override fun onAck() {}
                            },
                        )
                    }
                }
            }
        }

        override fun updateNotificationParams(params: NotificationParams) {
            ServiceState.notificationParams = params
        }

        override fun startService(options: VpnOptions, runTime: Long, result: IResultInterface) {
            launch {
                runLock.withLock {
                    ServiceState.options = options
                    val target = if (options.enable) VpnService::class else ProxyService::class
                    val startIntent = target.intent.setPackage(packageName)
                    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                        startForegroundService(startIntent)
                    } else {
                        startService(startIntent)
                    }
                    ServiceState.runTime = if (runTime > 0L) runTime else System.currentTimeMillis()
                    result.onResult(ServiceState.runTime)
                }
            }
        }

        override fun stopService(result: IResultInterface) {
            launch {
                runLock.withLock {
                    stopService(VpnService::class.intent.setPackage(packageName))
                    stopService(ProxyService::class.intent.setPackage(packageName))
                    ServiceState.runTime = 0L
                    result.onResult(0L)
                }
            }
        }

        override fun getRunTime(): Long = ServiceState.runTime
    }

    override fun onBind(intent: Intent?): IBinder = stub
}
