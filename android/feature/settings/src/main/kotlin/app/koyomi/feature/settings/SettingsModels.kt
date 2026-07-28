package app.koyomi.feature.settings

enum class SettingsPanel(
    val label: String,
    val isDeviceSpecific: Boolean = false,
) {
    Theme("Theme"),
    User("User Profile"),
    Notifications("Notifications"),
    Connection("Connection", isDeviceSpecific = true),
    Device("Device Settings", isDeviceSpecific = true),
}

data class SettingsNotification(
    val id: String,
    val type: String,
    val severity: String,
    val title: String,
    val message: String,
    val readAt: String,
    val createdAt: String,
)

data class NotificationsUiState(
    val notifications: List<SettingsNotification> = emptyList(),
    val unreadCount: Int = 0,
    val isLoading: Boolean = false,
    val errorMessage: String? = null,
)

data class SettingsUiState(
    val activePanel: SettingsPanel,
    val theme: String,
    val appVersion: String,
    val displayName: String,
    val username: String,
    val notifications: NotificationsUiState,
    val syncReadingState: Boolean,
    val downloadOnWifiOnly: Boolean,
    val keepScreenAwake: Boolean,
    val serverAddress: String,
    val connectionStatus: String,
    val lastSynchronizedAt: String,
)

sealed interface SettingsAction {
    data class OpenPanel(val panel: SettingsPanel) : SettingsAction
    data object ChangeTheme : SettingsAction
    data object LoadNotifications : SettingsAction
    data object OpenServerConnection : SettingsAction
    data object OpenStorage : SettingsAction
    data object SignOut : SettingsAction
    data object ToggleDownloadOnWifiOnly : SettingsAction
    data object ToggleKeepScreenAwake : SettingsAction
    data object ToggleSyncReadingState : SettingsAction
}

object SettingsFixtures {
    val default = SettingsUiState(
        activePanel = SettingsPanel.Theme,
        theme = "Light",
        appVersion = "0.3.0",
        displayName = "Reader",
        username = "reader",
        notifications = NotificationsUiState(),
        syncReadingState = true,
        downloadOnWifiOnly = false,
        keepScreenAwake = true,
        serverAddress = "",
        connectionStatus = "Not connected",
        lastSynchronizedAt = "",
    )
}
