package app.koyomi.android.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import app.koyomi.shared.network.AuthSessionDto
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import kotlinx.serialization.json.Json

class KeystoreSessionStore(context: Context) {
    private val preferences = context.getSharedPreferences("secure_session", Context.MODE_PRIVATE)
    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    fun readToken(serverId: String): String? {
        val encoded = preferences.getString(tokenKey(serverId), null) ?: return null
        return runCatching {
            decrypt(encoded)
        }.getOrElse {
            clear(serverId)
            null
        }
    }

    fun readSession(serverId: String): AuthSessionDto? {
        val encoded = preferences.getString(sessionKey(serverId), null) ?: return null
        return runCatching {
            json.decodeFromString<AuthSessionDto>(decrypt(encoded))
        }.getOrElse {
            preferences.edit().remove(sessionKey(serverId)).apply()
            null
        }
    }

    fun save(serverId: String, token: String, session: AuthSessionDto) {
        preferences.edit()
            .putString(tokenKey(serverId), encrypt(token))
            .putString(sessionKey(serverId), encrypt(json.encodeToString(session)))
            .apply()
    }

    fun updateSession(serverId: String, session: AuthSessionDto) {
        preferences.edit()
            .putString(sessionKey(serverId), encrypt(json.encodeToString(session)))
            .apply()
    }

    fun clear(serverId: String) {
        preferences.edit()
            .remove(tokenKey(serverId))
            .remove(sessionKey(serverId))
            .apply()
    }

    private fun encrypt(value: String): String {
        val cipher = Cipher.getInstance(transformation)
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        return listOf(cipher.iv, cipher.doFinal(value.encodeToByteArray()))
            .joinToString(".") { Base64.encodeToString(it, Base64.NO_WRAP) }
    }

    private fun decrypt(value: String): String {
        val parts = value.split('.', limit = 2)
        val cipher = Cipher.getInstance(transformation)
        cipher.init(
            Cipher.DECRYPT_MODE,
            secretKey(),
            GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)),
        )
        return cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)).decodeToString()
    }

    private fun secretKey(): SecretKey {
        val keyStore = KeyStore.getInstance(keyStoreName).apply { load(null) }
        (keyStore.getKey(keyAlias, null) as? SecretKey)?.let { return it }

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, keyStoreName).run {
            init(
                KeyGenParameterSpec.Builder(
                    keyAlias,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build(),
            )
            generateKey()
        }
    }

    private companion object {
        fun tokenKey(serverId: String) = "${serverId}_token"

        fun sessionKey(serverId: String) = "${serverId}_session"

        const val keyAlias = "koyomi.mobile.session"
        const val keyStoreName = "AndroidKeyStore"
        const val transformation = "AES/GCM/NoPadding"
    }
}
