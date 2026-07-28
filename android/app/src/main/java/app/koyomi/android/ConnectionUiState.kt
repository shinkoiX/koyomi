package app.koyomi.android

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
    val isBusy: Boolean = false,
    val error: String? = null,
    val canBrowseOffline: Boolean = false,
) {
    val usesInsecureTransport: Boolean
        get() {
            val address = serverAddress.trim()
            return !address.startsWith("https://", ignoreCase = true) || allowSelfSigned
        }
}
