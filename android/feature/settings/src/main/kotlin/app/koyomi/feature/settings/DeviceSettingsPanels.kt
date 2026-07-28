package app.koyomi.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp

@Composable
internal fun ConnectionSettingsPanel(
    state: SettingsUiState,
    onAction: (SettingsAction) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
        SettingsPanelTitle(stringResource(R.string.settings_connection))
        SettingsSection(stringResource(R.string.settings_home_server)) {
            SettingsValueRow(
                title = stringResource(R.string.settings_server_address),
                description = state.serverAddress.ifBlank {
                    stringResource(R.string.settings_connect_server_description)
                },
                value = state.connectionStatus,
                onClick = { onAction(SettingsAction.OpenServerConnection) },
            )
            if (state.lastSynchronizedAt.isNotBlank()) {
                SettingsValueRow(
                    title = stringResource(R.string.settings_catalog_snapshot),
                    description = stringResource(R.string.settings_catalog_snapshot_description),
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
        SettingsPanelTitle(stringResource(R.string.settings_device_settings))
        SettingsSection(stringResource(R.string.settings_reading_and_sync)) {
            SettingsToggleRow(
                title = stringResource(R.string.settings_keep_screen_awake),
                description = stringResource(R.string.settings_keep_screen_awake_description),
                checked = state.keepScreenAwake,
                onCheckedChange = { onAction(SettingsAction.ToggleKeepScreenAwake) },
            )
            SettingsToggleRow(
                title = stringResource(R.string.settings_sync_reading_state),
                description = stringResource(R.string.settings_sync_reading_state_description),
                checked = state.syncReadingState,
                onCheckedChange = { onAction(SettingsAction.ToggleSyncReadingState) },
            )
            SettingsToggleRow(
                title = stringResource(R.string.settings_download_wifi_only),
                description = stringResource(R.string.settings_download_wifi_only_description),
                checked = state.downloadOnWifiOnly,
                onCheckedChange = { onAction(SettingsAction.ToggleDownloadOnWifiOnly) },
            )
        }
        SettingsSection(stringResource(R.string.settings_device_storage)) {
            SettingsValueRow(
                title = stringResource(R.string.settings_offline_copies_and_cache),
                description = stringResource(
                    R.string.settings_offline_copies_and_cache_description,
                ),
                value = stringResource(R.string.settings_storage_example),
                onClick = { onAction(SettingsAction.OpenStorage) },
            )
        }
    }
}
