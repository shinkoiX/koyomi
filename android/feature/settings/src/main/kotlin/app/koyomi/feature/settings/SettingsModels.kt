package app.koyomi.feature.settings

import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import app.koyomi.shared.reader.readerSelectionMenuDefaults

enum class SettingsPanel(val isDeviceSpecific: Boolean = false) {
    Theme,
    Reading,
    Menu,
    User,
    Notifications,
    Connection(isDeviceSpecific = true),
    Device(isDeviceSpecific = true),
}

enum class ReaderSettingsKind {
    Epub,
    Manga,
}

data class ReaderShelfOption(
    val id: String,
    val title: String,
)

data class ReadingSettingsUiState(
    val epubSettings: EpubReaderAppearanceSettings = epubReaderAppearanceDefaults,
    val mangaSettings: MangaReaderAppearanceSettings = mangaReaderAppearanceDefaults,
    val epubScope: ReaderSettingsScope = ReaderSettingsScope.Global,
    val mangaScope: ReaderSettingsScope = ReaderSettingsScope.Global,
    val shelves: List<ReaderShelfOption> = emptyList(),
    val selectedShelfId: String? = null,
    val epubScopeChangePending: Boolean = false,
    val mangaScopeChangePending: Boolean = false,
)

data class MenuSettingsUiState(
    val settings: ReaderSelectionMenuSettings = readerSelectionMenuDefaults,
    val translationAvailable: Boolean = false,
)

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

enum class AppUpdateStatus {
    Idle,
    Checking,
    UpToDate,
    UpdateAvailable,
    Downloading,
    ReadyToInstall,
    PermissionRequired,
    Error,
}

data class AppUpdateUiState(
    val status: AppUpdateStatus = AppUpdateStatus.Idle,
    val latestVersionName: String? = null,
    val releaseNotes: String? = null,
    val downloadProgress: Float? = null,
    val downloadedBytes: Long = 0L,
    val totalBytes: Long? = null,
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
    val reading: ReadingSettingsUiState = ReadingSettingsUiState(),
    val menu: MenuSettingsUiState = MenuSettingsUiState(),
    val appUpdate: AppUpdateUiState = AppUpdateUiState(),
)

sealed interface SettingsAction {
    data class OpenPanel(val panel: SettingsPanel) : SettingsAction
    data class SelectReaderShelf(val shelfId: String?) : SettingsAction
    data class UpdateEpubReaderAppearance(
        val key: EpubAppearanceSettingKey,
        val settings: EpubReaderAppearanceSettings,
    ) : SettingsAction
    data class UpdateMangaReaderAppearance(
        val key: MangaAppearanceSettingKey,
        val settings: MangaReaderAppearanceSettings,
    ) : SettingsAction
    data class UpdateReaderSettingsScope(
        val kind: ReaderSettingsKind,
        val scope: ReaderSettingsScope,
    ) : SettingsAction
    data class ResetReaderSettings(val kind: ReaderSettingsKind) : SettingsAction
    data class UpdateReaderMenu(
        val settings: ReaderSelectionMenuSettings,
    ) : SettingsAction
    data object ConfirmReaderSettingsScope : SettingsAction
    data object CancelReaderSettingsScope : SettingsAction
    data object ChangeTheme : SettingsAction
    data object CheckForAppUpdate : SettingsAction
    data object DownloadAndInstallAppUpdate : SettingsAction
    data object LoadNotifications : SettingsAction
    data object OpenInstallPermissionSettings : SettingsAction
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
