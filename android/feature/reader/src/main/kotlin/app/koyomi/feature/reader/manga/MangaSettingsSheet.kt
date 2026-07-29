package app.koyomi.feature.reader.manga

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderNumericSetting
import app.koyomi.feature.reader.ReaderAnimatedBottomSheet
import app.koyomi.feature.reader.ReaderColorSetting
import app.koyomi.feature.reader.ReaderScopeChangeDialog
import app.koyomi.feature.reader.ReaderSheetMotion
import app.koyomi.feature.reader.ReaderSettingChips
import app.koyomi.feature.reader.ReaderSettingsHeader
import app.koyomi.feature.reader.ReaderSettingsResetButton
import app.koyomi.feature.reader.ReaderSettingsScopeSelector
import app.koyomi.feature.reader.ReaderSettingsSectionTitle
import app.koyomi.feature.reader.ReaderSwitchSetting
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.ReaderSettingsScope

@Composable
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
    ReaderAnimatedBottomSheet(
        onDismiss = onDismiss,
        motion = ReaderSheetMotion.Spring,
    ) { requestDismiss ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 320.dp)
                .fillMaxHeight(0.45f)
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp),
        ) {
            ReaderSettingsHeader(
                title = stringResource(R.string.reader_manga_reading_settings),
                onClose = requestDismiss,
            )
            ReaderSettingsScopeSelector(
                selected = scope,
                shelfAvailable = shelfAvailable,
                includeBook = includeBookScope,
                onSelect = onScopeChange,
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
                ReaderSwitchSetting(
                    title = stringResource(R.string.reader_pair_cover),
                    enabled = settings.doublePageIncludesCover,
                    onChange = {
                        onUpdate(
                            MangaAppearanceSettingKey.DoublePageIncludesCover,
                            settings.copy(doublePageIncludesCover = it),
                        )
                    },
                )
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
            MangaAppearanceSettings(settings, onUpdate)
            ReaderSettingsResetButton(onReset)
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
private fun MangaAppearanceSettings(
    settings: MangaReaderAppearanceSettings,
    onUpdate: (MangaAppearanceSettingKey, MangaReaderAppearanceSettings) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ReaderSettingsSectionTitle(stringResource(R.string.reader_appearance))
        BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
            if (maxWidth >= 600.dp) {
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    MangaBackgroundSetting(settings, onUpdate, Modifier.weight(1f))
                    MangaScaleSetting(settings, onUpdate, Modifier.weight(1f))
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    MangaBackgroundSetting(settings, onUpdate)
                    MangaScaleSetting(settings, onUpdate)
                }
            }
        }
    }
}

@Composable
private fun MangaBackgroundSetting(
    settings: MangaReaderAppearanceSettings,
    onUpdate: (MangaAppearanceSettingKey, MangaReaderAppearanceSettings) -> Unit,
    modifier: Modifier = Modifier,
) {
    ReaderColorSetting(
        title = stringResource(R.string.reader_background),
        values = MangaBackgroundColor.entries,
        selected = settings.backgroundColor,
        color = {
            when (it) {
                MangaBackgroundColor.White -> KoyomiColors.SurfaceMangaWhite
                MangaBackgroundColor.Gray -> KoyomiColors.SurfaceMangaGray
                MangaBackgroundColor.Black -> KoyomiColors.SurfaceMangaBlack
            }
        },
        description = { it.localizedName() },
        onSelect = {
            onUpdate(
                MangaAppearanceSettingKey.BackgroundColor,
                settings.copy(backgroundColor = it),
            )
        },
        modifier = modifier,
    )
}

@Composable
private fun MangaScaleSetting(
    settings: MangaReaderAppearanceSettings,
    onUpdate: (MangaAppearanceSettingKey, MangaReaderAppearanceSettings) -> Unit,
    modifier: Modifier = Modifier,
) {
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
        modifier = modifier,
    )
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
