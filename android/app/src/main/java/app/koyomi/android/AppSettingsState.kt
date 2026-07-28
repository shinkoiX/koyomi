package app.koyomi.android

import app.koyomi.feature.settings.SettingsAction

internal fun AppUiState.updateSettings(action: SettingsAction): AppUiState = copy(
    settings = when (action) {
        SettingsAction.ToggleDownloadOnWifiOnly -> settings.copy(
            downloadOnWifiOnly = !settings.downloadOnWifiOnly,
        )
        SettingsAction.ToggleKeepScreenAwake -> settings.copy(
            keepScreenAwake = !settings.keepScreenAwake,
        )
        SettingsAction.ToggleSyncReadingState -> settings.copy(
            syncReadingState = !settings.syncReadingState,
        )
        else -> settings
    },
)
