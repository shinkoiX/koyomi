package app.koyomi.feature.reader.epub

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
import app.koyomi.feature.reader.ReaderSettingsSectionTitle
import app.koyomi.feature.reader.ReaderSwitchSetting
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.ReaderBackgroundColor
import app.koyomi.shared.reader.ReaderFontFamily
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.ReaderTextColor

@Composable
@OptIn(ExperimentalMaterial3Api::class)
fun EpubSettingsSheet(
    settings: EpubReaderAppearanceSettings,
    scope: ReaderSettingsScope,
    shelfAvailable: Boolean,
    includeBookScope: Boolean = true,
    scopeChangePending: Boolean,
    onDismiss: () -> Unit,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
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
                title = stringResource(R.string.reader_reading_settings),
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
                        EpubAppearanceSettingKey.DoubleClickFullscreenMode,
                        settings.copy(doubleClickFullscreenMode = it),
                    )
                },
            )
            EpubTypographySettings(settings, onUpdate)
            EpubSpacingSettings(settings, onUpdate)
            ReaderSettingChips(
                title = stringResource(R.string.reader_writing_direction),
                values = EpubReadingDirection.entries,
                selected = settings.readingDirection,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        EpubAppearanceSettingKey.ReadingDirection,
                        settings.copy(readingDirection = it),
                    )
                },
            )
            ReaderSettingChips(
                title = stringResource(R.string.reader_reading_mode),
                values = EpubReadingMode.entries,
                selected = settings.readingMode,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        EpubAppearanceSettingKey.ReadingMode,
                        settings.copy(readingMode = it),
                    )
                },
            )
            EpubMarginSettings(settings, onUpdate)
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
private fun EpubTypographySettings(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
) {
    ReaderSettingsSectionTitle(stringResource(R.string.reader_typography_colors))
    ReaderSettingChips(
        title = stringResource(R.string.reader_font_family),
        values = ReaderFontFamily.entries,
        selected = settings.fontFamily,
        label = { it.localizedName() },
        onSelect = {
            onUpdate(EpubAppearanceSettingKey.FontFamily, settings.copy(fontFamily = it))
        },
    )
    ReaderSettingChips(
        title = stringResource(R.string.reader_text_color),
        values = ReaderTextColor.entries,
        selected = settings.textColor,
        label = { it.localizedName() },
        onSelect = {
            onUpdate(EpubAppearanceSettingKey.TextColor, settings.copy(textColor = it))
        },
    )
    ReaderSettingChips(
        title = stringResource(R.string.reader_background),
        values = ReaderBackgroundColor.entries,
        selected = settings.backgroundColor,
        label = { it.localizedName() },
        onSelect = {
            onUpdate(
                EpubAppearanceSettingKey.BackgroundColor,
                settings.copy(backgroundColor = it),
            )
        },
    )
    ReaderNumericSetting(
        title = stringResource(R.string.reader_font_size),
        value = settings.fontSize,
        min = 12f,
        max = 28f,
        step = 1f,
        suffix = " px",
        onChange = {
            onUpdate(EpubAppearanceSettingKey.FontSize, settings.copy(fontSize = it))
        },
    )
    ReaderNumericSetting(
        title = stringResource(R.string.reader_content_width),
        value = settings.contentWidth,
        min = 30f,
        max = 56f,
        step = 2f,
        suffix = " rem",
        onChange = {
            onUpdate(EpubAppearanceSettingKey.ContentWidth, settings.copy(contentWidth = it))
        },
    )
}

@Composable
private fun EpubSpacingSettings(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
) {
    ReaderSettingsSectionTitle(stringResource(R.string.reader_spacing))
    ReaderNumericSetting(
        title = stringResource(R.string.reader_line_height),
        value = settings.lineHeight,
        min = 1.3f,
        max = 2.2f,
        step = 0.05f,
        suffix = "",
        onChange = {
            onUpdate(EpubAppearanceSettingKey.LineHeight, settings.copy(lineHeight = it))
        },
    )
    ReaderNumericSetting(
        title = stringResource(R.string.reader_paragraph_spacing),
        value = settings.paragraphSpacing,
        min = 0f,
        max = 4f,
        step = 0.25f,
        suffix = " rem",
        onChange = {
            onUpdate(
                EpubAppearanceSettingKey.ParagraphSpacing,
                settings.copy(paragraphSpacing = it),
            )
        },
    )
    ReaderNumericSetting(
        title = stringResource(R.string.reader_letter_spacing),
        value = settings.letterSpacing,
        min = 0f,
        max = 0.12f,
        step = 0.01f,
        suffix = " em",
        onChange = {
            onUpdate(
                EpubAppearanceSettingKey.LetterSpacing,
                settings.copy(letterSpacing = it),
            )
        },
    )
}

@Composable
private fun EpubMarginSettings(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
) {
    ReaderSettingsSectionTitle(stringResource(R.string.reader_margins))
    when {
        settings.readingMode == EpubReadingMode.PageTurn -> {
            val key = if (settings.readingDirection == EpubReadingDirection.Horizontal) {
                EpubAppearanceSettingKey.HorizontalPageTurnMargins
            } else {
                EpubAppearanceSettingKey.VerticalPageTurnMargins
            }
            val margins = if (settings.readingDirection == EpubReadingDirection.Horizontal) {
                settings.horizontalPageTurnMargins
            } else {
                settings.verticalPageTurnMargins
            }
            fun update(next: app.koyomi.shared.reader.ReaderPageTurnMargins) {
                onUpdate(
                    key,
                    if (key == EpubAppearanceSettingKey.HorizontalPageTurnMargins) {
                        settings.copy(horizontalPageTurnMargins = next)
                    } else {
                        settings.copy(verticalPageTurnMargins = next)
                    },
                )
            }
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_top),
                value = margins.top,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            top = it,
                            bottom = if (margins.verticalLocked) it else margins.bottom,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_bottom),
                value = margins.bottom,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            bottom = it,
                            top = if (margins.verticalLocked) it else margins.top,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_vertical_margins),
                checked = margins.verticalLocked,
                onChange = { update(margins.copy(verticalLocked = it)) },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_left),
                value = margins.left,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            left = it,
                            right = if (margins.horizontalLocked) it else margins.right,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_right),
                value = margins.right,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            right = it,
                            left = if (margins.horizontalLocked) it else margins.left,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_horizontal_margins),
                checked = margins.horizontalLocked,
                onChange = { update(margins.copy(horizontalLocked = it)) },
            )
        }
        settings.readingDirection == EpubReadingDirection.Horizontal -> {
            val margins = settings.horizontalScrollMargins
            fun update(next: app.koyomi.shared.reader.ReaderHorizontalScrollMargins) {
                onUpdate(
                    EpubAppearanceSettingKey.HorizontalScrollMargins,
                    settings.copy(horizontalScrollMargins = next),
                )
            }
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_left),
                value = margins.left,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            left = it,
                            right = if (margins.locked) it else margins.right,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_right),
                value = margins.right,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            right = it,
                            left = if (margins.locked) it else margins.left,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_horizontal_margins),
                checked = margins.locked,
                onChange = { update(margins.copy(locked = it)) },
            )
        }
        else -> {
            val margins = settings.verticalScrollMargins
            fun update(next: app.koyomi.shared.reader.ReaderVerticalScrollMargins) {
                onUpdate(
                    EpubAppearanceSettingKey.VerticalScrollMargins,
                    settings.copy(verticalScrollMargins = next),
                )
            }
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_top),
                value = margins.top,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            top = it,
                            bottom = if (margins.locked) it else margins.bottom,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_bottom),
                value = margins.bottom,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            bottom = it,
                            top = if (margins.locked) it else margins.top,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_vertical_margins),
                checked = margins.locked,
                onChange = { update(margins.copy(locked = it)) },
            )
        }
    }
}

@Composable
private fun ReaderMarginLock(
    label: String,
    checked: Boolean,
    onChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = label,
            modifier = Modifier.weight(1f),
            color = KoyomiColors.FgSecondary,
        )
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun EpubReadingDirection.localizedName(): String = when (this) {
    EpubReadingDirection.Horizontal -> stringResource(R.string.reader_horizontal)
    EpubReadingDirection.Vertical -> stringResource(R.string.reader_vertical)
}

@Composable
private fun EpubReadingMode.localizedName(): String = when (this) {
    EpubReadingMode.Scroll -> stringResource(R.string.reader_scroll)
    EpubReadingMode.PageTurn -> stringResource(R.string.reader_page_turn)
}

@Composable
private fun ReaderFontFamily.localizedName(): String = when (this) {
    ReaderFontFamily.Serif -> stringResource(R.string.reader_serif)
    ReaderFontFamily.Sans -> stringResource(R.string.reader_sans)
    ReaderFontFamily.Mono -> stringResource(R.string.reader_mono)
}

@Composable
private fun ReaderTextColor.localizedName(): String = when (this) {
    ReaderTextColor.Primary -> stringResource(R.string.reader_primary)
    ReaderTextColor.Secondary -> stringResource(R.string.reader_secondary)
    ReaderTextColor.Tertiary -> stringResource(R.string.reader_tertiary)
    ReaderTextColor.White -> stringResource(R.string.reader_white)
}

@Composable
private fun ReaderBackgroundColor.localizedName(): String = when (this) {
    ReaderBackgroundColor.Light -> stringResource(R.string.reader_light)
    ReaderBackgroundColor.Warm -> stringResource(R.string.reader_warm)
    ReaderBackgroundColor.Dark -> stringResource(R.string.reader_dark)
}
