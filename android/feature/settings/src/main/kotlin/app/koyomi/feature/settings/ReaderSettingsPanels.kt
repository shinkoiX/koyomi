package app.koyomi.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.epub.EpubSettingsSheet
import app.koyomi.feature.reader.manga.MangaSettingsSheet
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderSelectionActionId
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.resolve

@Composable
internal fun ReadingSettingsPanel(
    state: ReadingSettingsUiState,
    onAction: (SettingsAction) -> Unit,
) {
    var shelfMenuOpen by remember { mutableStateOf(false) }
    var epubEditorOpen by remember { mutableStateOf(false) }
    var mangaEditorOpen by remember { mutableStateOf(false) }
    val selectedShelf = state.shelves.firstOrNull { it.id == state.selectedShelfId }

    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        Text(
            text = stringResource(R.string.settings_reading_settings),
            color = KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.headlineSmall,
        )
        Text(
            text = stringResource(R.string.settings_reading_settings_description),
            color = KoyomiColors.FgTertiary,
            style = MaterialTheme.typography.bodyMedium,
        )
        Box {
            OutlinedButton(onClick = { shelfMenuOpen = true }) {
                Text(
                    selectedShelf?.title
                        ?: stringResource(R.string.settings_global_reader_defaults),
                )
                Icon(Icons.Outlined.ExpandMore, contentDescription = null)
            }
            DropdownMenu(
                expanded = shelfMenuOpen,
                onDismissRequest = { shelfMenuOpen = false },
            ) {
                DropdownMenuItem(
                    text = { Text(stringResource(R.string.settings_global_reader_defaults)) },
                    onClick = {
                        shelfMenuOpen = false
                        onAction(SettingsAction.SelectReaderShelf(null))
                    },
                )
                state.shelves.forEach { shelf ->
                    DropdownMenuItem(
                        text = { Text(shelf.title) },
                        onClick = {
                            shelfMenuOpen = false
                            onAction(SettingsAction.SelectReaderShelf(shelf.id))
                        },
                    )
                }
            }
        }
        Button(
            onClick = { epubEditorOpen = true },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(stringResource(R.string.settings_edit_epub_reader))
        }
        Button(
            onClick = { mangaEditorOpen = true },
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(stringResource(R.string.settings_edit_manga_reader))
        }
    }

    if (epubEditorOpen) {
        EpubSettingsSheet(
            settings = state.epubSettings,
            scope = state.epubScope,
            shelfAvailable = state.selectedShelfId != null,
            includeBookScope = false,
            scopeChangePending = state.epubScopeChangePending,
            onDismiss = { epubEditorOpen = false },
            onUpdate = { key, settings ->
                onAction(SettingsAction.UpdateEpubReaderAppearance(key, settings))
            },
            onScopeChange = {
                onAction(
                    SettingsAction.UpdateReaderSettingsScope(
                        ReaderSettingsKind.Epub,
                        it,
                    ),
                )
            },
            onConfirmScopeChange = {
                onAction(SettingsAction.ConfirmReaderSettingsScope)
            },
            onCancelScopeChange = {
                onAction(SettingsAction.CancelReaderSettingsScope)
            },
            onReset = {
                onAction(SettingsAction.ResetReaderSettings(ReaderSettingsKind.Epub))
            },
        )
    }
    if (mangaEditorOpen) {
        val resolvedPageLayout = state.mangaSettings.pageLayoutMode.resolve(
            LocalConfiguration.current.screenWidthDp.toFloat(),
        )
        MangaSettingsSheet(
            settings = state.mangaSettings,
            scope = state.mangaScope,
            shelfAvailable = state.selectedShelfId != null,
            includeBookScope = false,
            resolvedDoublePage = resolvedPageLayout == MangaResolvedPageLayout.Double,
            scopeChangePending = state.mangaScopeChangePending,
            onDismiss = { mangaEditorOpen = false },
            onUpdate = { key, settings ->
                onAction(SettingsAction.UpdateMangaReaderAppearance(key, settings))
            },
            onScopeChange = {
                onAction(
                    SettingsAction.UpdateReaderSettingsScope(
                        ReaderSettingsKind.Manga,
                        it,
                    ),
                )
            },
            onConfirmScopeChange = {
                onAction(SettingsAction.ConfirmReaderSettingsScope)
            },
            onCancelScopeChange = {
                onAction(SettingsAction.CancelReaderSettingsScope)
            },
            onReset = {
                onAction(SettingsAction.ResetReaderSettings(ReaderSettingsKind.Manga))
            },
        )
    }
}

@Composable
internal fun MenuSettingsPanel(
    state: MenuSettingsUiState,
    onAction: (SettingsAction) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(18.dp)) {
        Text(
            text = stringResource(R.string.settings_reader_menu),
            color = KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.headlineSmall,
        )
        Text(
            text = stringResource(R.string.settings_reader_menu_description),
            color = KoyomiColors.FgTertiary,
            style = MaterialTheme.typography.bodyMedium,
        )
        OutlinedTextField(
            value = state.settings.chatGptPrompt,
            onValueChange = {
                onAction(
                    SettingsAction.UpdateReaderMenu(
                        state.settings.copy(chatGptPrompt = it),
                    ),
                )
            },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(stringResource(R.string.settings_chatgpt_prompt)) },
        )
        state.settings.actions.forEachIndexed { index, action ->
            val enabledCount = state.settings.actions.count { it.enabled }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = action.id.localizedName(),
                        color = KoyomiColors.FgPrimary,
                    )
                    if (action.id == ReaderSelectionActionId.Translate &&
                        !state.translationAvailable
                    ) {
                        Text(
                            text = stringResource(R.string.settings_translation_unavailable),
                            color = KoyomiColors.FgTertiary,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
                IconButton(
                    onClick = {
                        onAction(
                            SettingsAction.UpdateReaderMenu(
                                state.settings.copy(
                                    actions = state.settings.actions.move(index, index - 1),
                                ),
                            ),
                        )
                    },
                    enabled = index > 0,
                ) {
                    Icon(
                        Icons.AutoMirrored.Outlined.KeyboardArrowLeft,
                        contentDescription = stringResource(R.string.settings_move_earlier),
                    )
                }
                IconButton(
                    onClick = {
                        onAction(
                            SettingsAction.UpdateReaderMenu(
                                state.settings.copy(
                                    actions = state.settings.actions.move(index, index + 1),
                                ),
                            ),
                        )
                    },
                    enabled = index + 1 < state.settings.actions.size,
                ) {
                    Icon(
                        Icons.AutoMirrored.Outlined.KeyboardArrowRight,
                        contentDescription = stringResource(R.string.settings_move_later),
                    )
                }
                Switch(
                    checked = action.enabled,
                    onCheckedChange = { enabled ->
                        onAction(
                            SettingsAction.UpdateReaderMenu(
                                state.settings.copy(
                                    actions = state.settings.actions.map {
                                        if (it.id == action.id) {
                                            it.copy(enabled = enabled)
                                        } else {
                                            it
                                        }
                                    },
                                ),
                            ),
                        )
                    },
                    enabled = !action.enabled || enabledCount > 1,
                )
            }
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
        }
    }
}

@Composable
private fun ReaderSelectionActionId.localizedName(): String = when (this) {
    ReaderSelectionActionId.Copy -> stringResource(R.string.settings_action_copy)
    ReaderSelectionActionId.Search -> stringResource(R.string.settings_action_search)
    ReaderSelectionActionId.ChatGpt -> stringResource(R.string.settings_action_chatgpt)
    ReaderSelectionActionId.Share -> stringResource(R.string.settings_action_share)
    ReaderSelectionActionId.Translate -> stringResource(R.string.settings_action_translate)
}

private fun <T> List<T>.move(from: Int, to: Int): List<T> {
    val next = to.coerceIn(indices)
    return toMutableList().apply {
        add(next, removeAt(from))
    }
}
