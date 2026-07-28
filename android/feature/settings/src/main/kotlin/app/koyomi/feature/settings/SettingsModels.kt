package app.koyomi.feature.settings

data class SettingsUiState(
    val theme: String,
    val syncReadingState: Boolean,
    val downloadOnWifiOnly: Boolean,
    val keepScreenAwake: Boolean,
    val serverAddress: String,
    val connectionStatus: String,
    val lastSynchronizedAt: String,
)

sealed interface SettingsAction {
    data object ChangeTheme : SettingsAction
    data object OpenServerConnection : SettingsAction
    data object OpenStorage : SettingsAction
    data object ToggleDownloadOnWifiOnly : SettingsAction
    data object ToggleKeepScreenAwake : SettingsAction
    data object ToggleSyncReadingState : SettingsAction
}

object SettingsFixtures {
    val default = SettingsUiState(
        theme = "System",
        syncReadingState = true,
        downloadOnWifiOnly = false,
        keepScreenAwake = true,
        serverAddress = "",
        connectionStatus = "Not connected",
        lastSynchronizedAt = "",
    )
}
