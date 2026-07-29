package app.koyomi.feature.reader.epub

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderColorSetting
import app.koyomi.feature.reader.ReaderDropdownSetting
import app.koyomi.feature.reader.ReaderNumericSetting
import app.koyomi.feature.reader.ReaderSettingsSectionTitle
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderBackgroundColor
import app.koyomi.shared.reader.ReaderFontFamily
import app.koyomi.shared.reader.ReaderTextColor

@Composable
internal fun EpubTypographySettings(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ReaderSettingsSectionTitle(stringResource(R.string.reader_typography_colors))
        BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
            val twoColumns = maxWidth >= 600.dp
            Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                if (twoColumns) {
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        EpubFontSizeSetting(settings, onUpdate, Modifier.weight(1f))
                        EpubFontFamilySetting(settings, onUpdate, Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                        EpubTextColorSetting(settings, onUpdate, Modifier.weight(1f))
                        EpubBackgroundSetting(settings, onUpdate, Modifier.weight(1f))
                    }
                } else {
                    EpubFontSizeSetting(settings, onUpdate)
                    EpubFontFamilySetting(settings, onUpdate)
                    EpubTextColorSetting(settings, onUpdate)
                    EpubBackgroundSetting(settings, onUpdate)
                }
            }
        }
    }
}

@Composable
internal fun EpubSpacingSettings(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ReaderSettingsSectionTitle(stringResource(R.string.reader_spacing))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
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
                suffix = "",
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
                suffix = "",
                onChange = {
                    onUpdate(
                        EpubAppearanceSettingKey.LetterSpacing,
                        settings.copy(letterSpacing = it),
                    )
                },
            )
        }
    }
}

@Composable
private fun EpubFontSizeSetting(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
    modifier: Modifier = Modifier,
) {
    ReaderNumericSetting(
        title = stringResource(R.string.reader_font_size),
        value = settings.fontSize,
        min = 12f,
        max = 28f,
        step = 1f,
        suffix = "",
        onChange = {
            onUpdate(EpubAppearanceSettingKey.FontSize, settings.copy(fontSize = it))
        },
        modifier = modifier,
    )
}

@Composable
private fun EpubFontFamilySetting(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
    modifier: Modifier = Modifier,
) {
    ReaderDropdownSetting(
        title = stringResource(R.string.reader_font_family),
        values = ReaderFontFamily.entries,
        selected = settings.fontFamily,
        label = { it.localizedName() },
        onSelect = {
            onUpdate(EpubAppearanceSettingKey.FontFamily, settings.copy(fontFamily = it))
        },
        modifier = modifier,
    )
}

@Composable
private fun EpubTextColorSetting(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
    modifier: Modifier = Modifier,
) {
    ReaderColorSetting(
        title = stringResource(R.string.reader_text_color),
        values = ReaderTextColor.entries,
        selected = settings.textColor,
        color = {
            when (it) {
                ReaderTextColor.Primary -> KoyomiColors.FgPrimary
                ReaderTextColor.Secondary -> KoyomiColors.FgSecondary
                ReaderTextColor.Tertiary -> KoyomiColors.FgTertiary
                ReaderTextColor.White -> KoyomiColors.Surface
            }
        },
        description = { it.localizedName() },
        onSelect = {
            onUpdate(EpubAppearanceSettingKey.TextColor, settings.copy(textColor = it))
        },
        modifier = modifier,
    )
}

@Composable
private fun EpubBackgroundSetting(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
    modifier: Modifier = Modifier,
) {
    ReaderColorSetting(
        title = stringResource(R.string.reader_background),
        values = ReaderBackgroundColor.entries,
        selected = settings.backgroundColor,
        color = {
            when (it) {
                ReaderBackgroundColor.Light -> KoyomiColors.SurfaceReader
                ReaderBackgroundColor.Warm -> KoyomiColors.SurfaceReaderWarm
                ReaderBackgroundColor.Dark -> KoyomiColors.SurfaceReaderDark
            }
        },
        description = { it.localizedName() },
        onSelect = { background ->
            onUpdate(
                EpubAppearanceSettingKey.BackgroundColor,
                settings.copy(backgroundColor = background),
            )
            onUpdate(
                EpubAppearanceSettingKey.TextColor,
                settings.copy(
                    backgroundColor = background,
                    textColor = if (background == ReaderBackgroundColor.Dark) {
                        ReaderTextColor.White
                    } else {
                        ReaderTextColor.Primary
                    },
                ),
            )
        },
        modifier = modifier,
    )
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
