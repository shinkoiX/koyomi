package app.koyomi.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

@Composable
internal fun ConnectionSettingsPanel(
    state: SettingsUiState,
    onAction: (SettingsAction) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
        SettingsPanelTitle("Connection")
        SettingsSection("Home server") {
            SettingsValueRow(
                title = "Server address",
                description = state.serverAddress.ifBlank {
                    "Connect to a Koyomi server to synchronize your library."
                },
                value = state.connectionStatus,
                onClick = { onAction(SettingsAction.OpenServerConnection) },
            )
            if (state.lastSynchronizedAt.isNotBlank()) {
                SettingsValueRow(
                    title = "Catalog snapshot",
                    description = "The UI reads this local copy online and offline.",
                    value = state.lastSynchronizedAt,
                    onClick = {},
                )
            }
        }
    }
}

@Composable
internal fun DeviceSettingsPanel(
    state: SettingsUiState,
    onAction: (SettingsAction) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(40.dp)) {
        SettingsPanelTitle("Device Settings")
        SettingsSection("Reading and sync") {
            SettingsToggleRow(
                title = "Keep screen awake",
                description = "Prevent sleep while a book is open.",
                checked = state.keepScreenAwake,
                onCheckedChange = { onAction(SettingsAction.ToggleKeepScreenAwake) },
            )
            SettingsToggleRow(
                title = "Sync reading state",
                description = "Progress and favorites follow this reader.",
                checked = state.syncReadingState,
                onCheckedChange = { onAction(SettingsAction.ToggleSyncReadingState) },
            )
            SettingsToggleRow(
                title = "Download on Wi-Fi only",
                description = "Large offline copies wait for Wi-Fi.",
                checked = state.downloadOnWifiOnly,
                onCheckedChange = { onAction(SettingsAction.ToggleDownloadOnWifiOnly) },
            )
        }
        SettingsSection("Device storage") {
            SettingsValueRow(
                title = "Offline copies and cache",
                description = "Manage durable books separately from reclaimable cache.",
                value = "2.4 GB",
                onClick = { onAction(SettingsAction.OpenStorage) },
            )
        }
    }
}
