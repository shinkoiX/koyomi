package app.koyomi.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiBreakpoints
import app.koyomi.core.designsystem.KoyomiSizes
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
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val showSideBySide = maxWidth >= KoyomiBreakpoints.Medium
            val showThemeCardsInRow = maxWidth >= KoyomiBreakpoints.Small

            LazyColumn(
                modifier = Modifier
                    .widthIn(max = KoyomiSizes.PageMaxWidth)
                    .fillMaxSize(),
                contentPadding = PaddingValues(
                    start = KoyomiSpacing.PageHorizontal,
                    top = KoyomiSpacing.PageVertical,
                    end = KoyomiSpacing.PageHorizontal,
                    bottom = KoyomiSpacing.PageVertical,
                ),
            ) {
                item(key = state.activePanel) {
                    if (showSideBySide) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(64.dp),
                        ) {
                            SettingsSidebar(
                                activePanel = state.activePanel,
                                unreadCount = state.notifications.unreadCount,
                                onSelectPanel = {
                                    onAction(SettingsAction.OpenPanel(it))
                                },
                                modifier = Modifier.width(256.dp),
                            )
                            SettingsPanelContent(
                                state = state,
                                showThemeCardsInRow = showThemeCardsInRow,
                                onAction = onAction,
                                modifier = Modifier.weight(1f),
                            )
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
                            SettingsSidebar(
                                activePanel = state.activePanel,
                                unreadCount = state.notifications.unreadCount,
                                onSelectPanel = {
                                    onAction(SettingsAction.OpenPanel(it))
                                },
                            )
                            SettingsPanelContent(
                                state = state,
                                showThemeCardsInRow = showThemeCardsInRow,
                                onAction = onAction,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsPanelContent(
    state: SettingsUiState,
    showThemeCardsInRow: Boolean,
    onAction: (SettingsAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        when (state.activePanel) {
            SettingsPanel.Theme -> ThemeSettingsPanel(
                selectedTheme = state.theme,
                appVersion = state.appVersion,
                appUpdate = state.appUpdate,
                showCardsInRow = showThemeCardsInRow,
                onSelectTheme = { onAction(SettingsAction.ChangeTheme) },
                onAction = onAction,
            )
            SettingsPanel.Reading -> ReadingSettingsPanel(
                state = state.reading,
                onAction = onAction,
            )
            SettingsPanel.Menu -> MenuSettingsPanel(
                state = state.menu,
                onAction = onAction,
            )
            SettingsPanel.User -> UserSettingsPanel(
                displayName = state.displayName,
                onSignOut = { onAction(SettingsAction.SignOut) },
            )
            SettingsPanel.Notifications -> NotificationsPanel(
                state = state.notifications,
                onRefresh = { onAction(SettingsAction.LoadNotifications) },
            )
            SettingsPanel.Connection -> ConnectionSettingsPanel(state, onAction)
            SettingsPanel.Device -> DeviceSettingsPanel(state, onAction)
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
