package app.koyomi.android

import app.koyomi.android.data.ServerProfile
import app.koyomi.shared.network.AuthSessionDto

enum class ConnectionStage {
    Loading,
    ServerSetup,
    SecurityWarning,
    Login,
    Ready,
}

data class ConnectionUiState(
    val stage: ConnectionStage = ConnectionStage.Loading,
    val serverAddress: String = "",
    val allowSelfSigned: Boolean = false,
    val authMode: String = "",
    val displayName: String = "",
    val username: String = "",
    val isBusy: Boolean = false,
    val error: String? = null,
    val usernameError: String? = null,
    val passwordError: String? = null,
    val externalAuthUrl: String? = null,
    val canBrowseOffline: Boolean = false,
) {
    val usesInsecureTransport: Boolean
        get() {
            val address = serverAddress.trim()
            return !address.startsWith("https://", ignoreCase = true) || allowSelfSigned
    }
}

internal fun ConnectionUiState.restore(
    profile: ServerProfile,
    hasStoredToken: Boolean,
    session: AuthSessionDto?,
): ConnectionUiState =
    copy(
        stage = if (hasStoredToken) ConnectionStage.Ready else ConnectionStage.Loading,
        serverAddress = profile.baseUrl,
        allowSelfSigned = profile.allowSelfSigned,
        authMode = profile.authMode,
        displayName = session?.displayName.orEmpty(),
        username = session?.username.orEmpty(),
        error = null,
    )
