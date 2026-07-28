package app.koyomi.android.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class KeystoreSessionStore(context: Context) {
    private val preferences = context.getSharedPreferences("secure_session", Context.MODE_PRIVATE)

    fun readToken(serverId: String): String? {
        val encoded = preferences.getString("${serverId}_token", null) ?: return null
        return runCatching {
            val parts = encoded.split('.', limit = 2)
            val cipher = Cipher.getInstance(transformation)
            cipher.init(
                Cipher.DECRYPT_MODE,
                secretKey(),
                GCMParameterSpec(128, Base64.decode(parts[0], Base64.NO_WRAP)),
            )
            cipher.doFinal(Base64.decode(parts[1], Base64.NO_WRAP)).decodeToString()
        }.getOrElse {
            clearToken(serverId)
            null
        }
    }

    fun saveToken(serverId: String, token: String) {
        val cipher = Cipher.getInstance(transformation)
        cipher.init(Cipher.ENCRYPT_MODE, secretKey())
        val value = listOf(cipher.iv, cipher.doFinal(token.encodeToByteArray()))
            .joinToString(".") { Base64.encodeToString(it, Base64.NO_WRAP) }
        preferences.edit().putString("${serverId}_token", value).apply()
    }

    fun clearToken(serverId: String) {
        preferences.edit().remove("${serverId}_token").apply()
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
        const val keyAlias = "koyomi.mobile.session"
        const val keyStoreName = "AndroidKeyStore"
        const val transformation = "AES/GCM/NoPadding"
    }
}
