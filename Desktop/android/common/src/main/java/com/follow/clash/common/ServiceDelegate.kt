package com.follow.clash.common

import android.app.Application
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.IBinder
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import java.util.concurrent.atomic.AtomicBoolean

fun Application.bindServiceFlow(intent: Intent): Flow<Pair<IBinder?, String>> = callbackFlow {
    val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            trySend(binder to "")
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            trySend(null to "Service disconnected")
        }
    }
    val flags = Context.BIND_AUTO_CREATE or Context.BIND_IMPORTANT
    if (!bindService(intent, connection, flags)) {
        trySend(null to "bindService returned false")
        close()
        return@callbackFlow
    }
    awaitClose {
        runCatching { unbindService(connection) }
    }
}

private const val AIDL_CHUNK_SIZE = 512 * 1024

fun String.chunkedForAidl(): List<ByteArray> {
    val bytes = toByteArray(Charsets.UTF_8)
    if (bytes.isEmpty()) return listOf(byteArrayOf())
    return bytes.asList().chunked(AIDL_CHUNK_SIZE).map { chunk ->
        ByteArray(chunk.size) { idx -> chunk[idx] }
    }
}

fun List<ByteArray?>.formatString(): String = buildString {
    for (chunk in this@formatString) {
        if (chunk != null && chunk.isNotEmpty()) {
            append(String(chunk, Charsets.UTF_8))
        }
    }
}

class ServiceDelegate<T>(
    private val intent: Intent,
    private val onServiceDisconnected: ((String) -> Unit)? = null,
    private val interfaceCreator: (IBinder) -> T,
) : CoroutineScope by CoroutineScope(SupervisorJob() + Dispatchers.Default) {

    private val bindingState = AtomicBoolean(false)
    private val serviceState = MutableStateFlow<Pair<T?, String>?>(null)
    private var job: Job? = null

    private fun handleBind(data: Pair<IBinder?, String>) {
        val binder = data.first
        if (binder != null) {
            serviceState.value = interfaceCreator(binder) to data.second
        } else {
            serviceState.value = null to data.second
            unbind()
            onServiceDisconnected?.invoke(data.second)
            bindingState.set(false)
        }
    }

    fun bind() {
        if (!bindingState.compareAndSet(false, true)) return
        job?.cancel()
        job = null
        serviceState.value = null
        job = launch {
            runCatching {
                GlobalState.application.bindServiceFlow(intent).collect { handleBind(it) }
            }.onFailure { err ->
                GlobalState.log("ServiceDelegate bind failed: $err")
                handleBind(null to (err.message ?: "bind failed"))
            }
        }
    }

    suspend fun <R> useService(
        timeoutMillis: Long = 5000,
        block: suspend (T) -> R,
    ): Result<R> = runCatching {
        withTimeout(timeoutMillis) {
            val state = serviceState.filterNotNull().first()
            val service = state.first ?: throw IllegalStateException(state.second)
            withContext(Dispatchers.Default) { block(service) }
        }
    }

    fun unbind() {
        if (!bindingState.compareAndSet(true, false)) return
        job?.cancel()
        job = null
        serviceState.value = null
    }
}
