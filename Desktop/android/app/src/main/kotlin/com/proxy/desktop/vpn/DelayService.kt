package com.proxy.desktop.vpn

import com.proxy.desktop.core.ActionMethod
import com.proxy.desktop.core.CoreBridge
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import org.json.JSONObject
import kotlinx.coroutines.withTimeout

object DelayService {
    const val DEFAULT_TEST_URL = "https://www.gstatic.com/generate_204"
    const val BATCH_SIZE = 30
    const val NODE_TIMEOUT_MS = 5000
    const val IPC_TIMEOUT_MS = 10_000L

    fun parseDelayResult(raw: String?): Int {
        val text = raw?.trim().orEmpty()
        if (text.isEmpty()) return -1
        return runCatching {
            val json = JSONObject(text)
            when {
                json.has("value") -> json.optInt("value", -1)
                json.has("Value") -> json.optInt("Value", -1)
                else -> -1
            }
        }.getOrDefault(-1)
    }

    suspend fun testNodeDelay(core: CoreBridge, proxyName: String, testUrl: String = DEFAULT_TEST_URL): Int =
        withContext(Dispatchers.IO) {
            val payload = JSONObject().apply {
                put("proxy-name", proxyName)
                put("timeout", NODE_TIMEOUT_MS)
                put("test-url", testUrl)
            }.toString()
            runCatching {
                withTimeout(IPC_TIMEOUT_MS) {
                    parseDelayResult(core.invokeString(ActionMethod.ASYNC_TEST_DELAY, payload))
                }
            }.getOrDefault(-1)
        }

    suspend fun testNodesInBatches(
        core: CoreBridge,
        nodeNames: List<String>,
        testUrl: String = DEFAULT_TEST_URL,
        onNodeDone: suspend (String, Int) -> Unit
    ) = coroutineScope {
        nodeNames.chunked(BATCH_SIZE).forEach { batch ->
            batch.map { name ->
                async {
                    val delay = testNodeDelay(core, name, testUrl)
                    onNodeDone(name, delay)
                }
            }.awaitAll()
        }
    }
}
