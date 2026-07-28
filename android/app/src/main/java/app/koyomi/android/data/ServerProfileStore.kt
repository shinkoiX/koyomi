package app.koyomi.android.data

import android.content.Context
import app.koyomi.shared.network.normalizeServerUrl
import java.security.MessageDigest

data class ServerProfile(
    val id: String,
    val baseUrl: String,
    val allowSelfSigned: Boolean,
    val authMode: String = "",
)

class ServerProfileStore(context: Context) {
    private val preferences = context.getSharedPreferences("server_profile", Context.MODE_PRIVATE)

    fun read(): ServerProfile? {
        val baseUrl = preferences.getString("base_url", null) ?: return null
        return ServerProfile(
            id = serverId(baseUrl),
            baseUrl = baseUrl,
            allowSelfSigned = preferences.getBoolean("allow_self_signed", false),
            authMode = preferences.getString("auth_mode", "").orEmpty(),
        )
    }

    fun save(baseUrl: String, allowSelfSigned: Boolean, authMode: String): ServerProfile {
        val normalized = normalizeServerUrl(baseUrl)
        val profile = ServerProfile(
            id = serverId(normalized),
            baseUrl = normalized,
            allowSelfSigned = allowSelfSigned,
            authMode = authMode,
        )
        preferences.edit()
            .putString("base_url", profile.baseUrl)
            .putBoolean("allow_self_signed", profile.allowSelfSigned)
            .putString("auth_mode", profile.authMode)
            .apply()
        return profile
    }

    fun clear() {
        preferences.edit().clear().apply()
    }

    private fun serverId(baseUrl: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest(baseUrl.encodeToByteArray())
            .take(16)
            .joinToString("") { byte -> "%02x".format(byte) }
}
