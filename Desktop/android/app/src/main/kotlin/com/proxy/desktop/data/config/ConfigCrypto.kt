package com.proxy.desktop.data.config

import android.util.Base64
import org.json.JSONObject
import java.nio.ByteBuffer
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/** 对齐 Desktop/src/main/services/config-crypto.ts 与 Dart DecryptService */
object ConfigCrypto {
    private const val NONCE_LEN = 16
    private const val TAG_LEN = 16
    private const val KEY_BYTES = 32

    fun decryptConfigData(encryptedBase64: String, keyBase64: String): JSONObject? {
        return try {
            val keyBytes = Base64.decode(keyBase64.trim(), Base64.DEFAULT)
            if (keyBytes.size != KEY_BYTES) return null

            val encrypted = Base64.decode(encryptedBase64.trim().replace("\\s".toRegex(), ""), Base64.DEFAULT)
            if (encrypted.size < NONCE_LEN + TAG_LEN) return null

            val nonce = encrypted.copyOfRange(0, NONCE_LEN)
            val tag = encrypted.copyOfRange(encrypted.size - TAG_LEN, encrypted.size)
            val ciphertext = encrypted.copyOfRange(NONCE_LEN, encrypted.size - TAG_LEN)

            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(keyBytes, "AES"), GCMParameterSpec(128, nonce))
            val plain = cipher.doFinal(ByteBuffer.allocate(ciphertext.size + TAG_LEN).apply {
                put(ciphertext)
                put(tag)
            }.array())

            JSONObject(String(plain, Charsets.UTF_8))
        } catch (_: Exception) {
            null
        }
    }
}
