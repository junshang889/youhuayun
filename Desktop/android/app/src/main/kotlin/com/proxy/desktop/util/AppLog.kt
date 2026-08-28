package com.proxy.desktop.util

import android.util.Log
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.CopyOnWriteArrayList

/** 应用内 + Logcat 双写日志，便于调试 VPN 连接 */
object AppLog {
    private const val TAG = "ProxyDesktop"
    private const val MAX_LINES = 200
    private val lines = CopyOnWriteArrayList<String>()
    private val timeFmt = SimpleDateFormat("HH:mm:ss.SSS", Locale.getDefault())

    private val listeners = CopyOnWriteArrayList<(List<String>) -> Unit>()

    fun addListener(listener: (List<String>) -> Unit) {
        listeners.add(listener)
        listener(snapshot())
    }

    fun removeListener(listener: (List<String>) -> Unit) {
        listeners.remove(listener)
    }

    fun d(step: String, detail: String = "") {
        write("D", step, detail)
    }

    fun e(step: String, err: Throwable) {
        write("E", step, err.message ?: err.javaClass.simpleName)
        Log.e(TAG, step, err)
    }

    fun e(step: String, detail: String) {
        write("E", step, detail)
        Log.e(TAG, "$step: $detail")
    }

    fun snapshot(): List<String> = lines.toList()

    fun clear() {
        lines.clear()
        notifyListeners()
    }

    private fun write(level: String, step: String, detail: String) {
        val line = buildString {
            append(timeFmt.format(Date()))
            append(" [")
            append(level)
            append("] ")
            append(step)
            if (detail.isNotBlank()) {
                append(" — ")
                append(detail)
            }
        }
        lines.add(line)
        while (lines.size > MAX_LINES) {
            lines.removeAt(0)
        }
        Log.i(TAG, line)
        notifyListeners()
    }

    private fun notifyListeners() {
        val snap = snapshot()
        listeners.forEach { runCatching { it(snap) } }
    }
}
