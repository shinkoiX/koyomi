package app.koyomi.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme

@Composable
fun SettingsScreen(
    state: SettingsUiState,
    navigation: KoyomiAppNavigation,
    onAction: (SettingsAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    KoyomiAppShell(
        navigation = navigation,
        modifier = modifier,
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = 820.dp)
                .fillMaxSize(),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = KoyomiSpacing.PageVertical,
                end = KoyomiSpacing.PageHorizontal,
                bottom = KoyomiSpacing.PageVertical,
            ),
            verticalArrangement = Arrangement.spacedBy(40.dp),
        ) {
            item(key = "title") {
                Text(
                    text = "Settings",
                    color = KoyomiColors.FgPrimary,
                    style = MaterialTheme.typography.headlineMedium,
                )
            }
            item(key = "connection") {
                SettingsSection("Connection") {
                    SettingsValueRow(
                        title = "Home server",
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
            item(key = "appearance") {
                SettingsSection("Appearance") {
                    SettingsValueRow(
                        title = "Theme",
                        description = "Follow the device or choose an app appearance.",
                        value = state.theme,
                        onClick = { onAction(SettingsAction.ChangeTheme) },
                    )
                    SettingsToggleRow(
                        title = "Keep screen awake",
                        description = "Prevent sleep while a book is open.",
                        checked = state.keepScreenAwake,
                        onCheckedChange = { onAction(SettingsAction.ToggleKeepScreenAwake) },
                    )
                }
            }
            item(key = "sync") {
                SettingsSection("Reading and sync") {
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
            }
            item(key = "storage") {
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
    }
}

@Preview(name = "Settings Phone", widthDp = 393, heightDp = 873, showBackground = true)
@Composable
private fun SettingsPhonePreview() {
    KoyomiTheme {
        SettingsScreen(
            state = SettingsFixtures.default,
            navigation = previewNavigation(),
            onAction = {},
        )
    }
}

@Preview(name = "Settings Tablet", widthDp = 1024, heightDp = 800, showBackground = true)
@Composable
private fun SettingsTabletPreview() {
    KoyomiTheme {
        SettingsScreen(
            state = SettingsFixtures.default,
            navigation = previewNavigation(),
            onAction = {},
        )
    }
}

private fun previewNavigation() = KoyomiAppNavigation(
    selected = null,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)
