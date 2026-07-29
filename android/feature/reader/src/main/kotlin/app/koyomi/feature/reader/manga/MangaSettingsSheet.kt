package app.koyomi.feature.reader.manga

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderNumericSetting
import app.koyomi.feature.reader.ReaderScopeChangeDialog
import app.koyomi.feature.reader.ReaderSettingChips
import app.koyomi.feature.reader.ReaderSettingsHeader
import app.koyomi.feature.reader.ReaderSettingsScopeSelector
import app.koyomi.feature.reader.ReaderSwitchSetting
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.ReaderSettingsScope

@Composable
@OptIn(ExperimentalMaterial3Api::class)
fun MangaSettingsSheet(
    settings: MangaReaderAppearanceSettings,
    scope: ReaderSettingsScope,
    shelfAvailable: Boolean,
    includeBookScope: Boolean = true,
    resolvedDoublePage: Boolean,
    scopeChangePending: Boolean,
    onDismiss: () -> Unit,
    onUpdate: (MangaAppearanceSettingKey, MangaReaderAppearanceSettings) -> Unit,
    onScopeChange: (ReaderSettingsScope) -> Unit,
    onConfirmScopeChange: () -> Unit,
    onCancelScopeChange: () -> Unit,
    onReset: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = KoyomiColors.Surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .fillMaxHeight(0.45f)
                .heightIn(min = 320.dp)
                .padding(horizontal = 24.dp)
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            ReaderSettingsHeader(
                title = stringResource(R.string.reader_manga_reading_settings),
                onReset = onReset,
                onClose = onDismiss,
            )
            ReaderSettingsScopeSelector(
                selected = scope,
                shelfAvailable = shelfAvailable,
                includeBook = includeBookScope,
                onSelect = onScopeChange,
            )
            ReaderSwitchSetting(
                title = stringResource(R.string.reader_double_click_fullscreen),
                enabled = settings.doubleClickFullscreenMode,
                onChange = {
                    onUpdate(
                        MangaAppearanceSettingKey.DoubleClickFullscreenMode,
                        settings.copy(doubleClickFullscreenMode = it),
                    )
                },
            )
            ReaderSettingChips(
                title = stringResource(R.string.reader_page_layout),
                values = MangaPageLayout.entries,
                selected = settings.pageLayoutMode,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        MangaAppearanceSettingKey.PageLayoutMode,
                        settings.copy(pageLayoutMode = it),
                    )
                },
            )
            if (resolvedDoublePage) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(stringResource(R.string.reader_pair_cover))
                        Text(
                            text = stringResource(R.string.reader_pair_cover_description),
                            color = KoyomiColors.FgTertiary,
                        )
                    }
                    Switch(
                        checked = settings.doublePageIncludesCover,
                        onCheckedChange = {
                            onUpdate(
                                MangaAppearanceSettingKey.DoublePageIncludesCover,
                                settings.copy(doublePageIncludesCover = it),
                            )
                        },
                    )
                }
            }
            ReaderSettingChips(
                title = stringResource(R.string.reader_reading_mode),
                values = MangaReadingMode.entries,
                selected = settings.readingMode,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        MangaAppearanceSettingKey.ReadingMode,
                        settings.copy(readingMode = it),
                    )
                },
            )
            if (settings.readingMode == MangaReadingMode.PageTurn) {
                ReaderSettingChips(
                    title = stringResource(R.string.reader_direction),
                    values = MangaReadingDirection.entries,
                    selected = settings.pageTurnDirection,
                    label = { it.localizedName() },
                    onSelect = {
                        onUpdate(
                            MangaAppearanceSettingKey.PageTurnDirection,
                            settings.copy(pageTurnDirection = it),
                        )
                    },
                )
            }
            ReaderSettingChips(
                title = stringResource(R.string.reader_background),
                values = MangaBackgroundColor.entries,
                selected = settings.backgroundColor,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        MangaAppearanceSettingKey.BackgroundColor,
                        settings.copy(backgroundColor = it),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_page_scale),
                value = settings.pageScale.toFloat(),
                min = 60f,
                max = 160f,
                step = 5f,
                suffix = "%",
                onChange = {
                    onUpdate(
                        MangaAppearanceSettingKey.PageScale,
                        settings.copy(pageScale = it.toInt()),
                    )
                },
            )
        }
    }

    if (scopeChangePending) {
        ReaderScopeChangeDialog(
            onConfirm = onConfirmScopeChange,
            onCancel = onCancelScopeChange,
        )
    }
}

@Composable
private fun MangaReadingMode.localizedName(): String = when (this) {
    MangaReadingMode.Scroll -> stringResource(R.string.reader_scroll)
    MangaReadingMode.PageTurn -> stringResource(R.string.reader_page_turn)
}

@Composable
private fun MangaPageLayout.localizedName(): String = when (this) {
    MangaPageLayout.Adaptive -> stringResource(R.string.reader_adaptive)
    MangaPageLayout.Original -> stringResource(R.string.reader_original)
    MangaPageLayout.Single -> stringResource(R.string.reader_single)
    MangaPageLayout.Double -> stringResource(R.string.reader_double)
}

@Composable
private fun MangaReadingDirection.localizedName(): String = when (this) {
    MangaReadingDirection.RightToLeft -> stringResource(R.string.reader_right_to_left)
    MangaReadingDirection.LeftToRight -> stringResource(R.string.reader_left_to_right)
}

@Composable
private fun MangaBackgroundColor.localizedName(): String = when (this) {
    MangaBackgroundColor.White -> stringResource(R.string.reader_white)
    MangaBackgroundColor.Gray -> stringResource(R.string.reader_gray)
    MangaBackgroundColor.Black -> stringResource(R.string.reader_black)
}
