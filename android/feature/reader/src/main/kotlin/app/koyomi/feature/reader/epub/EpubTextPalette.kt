package app.koyomi.feature.reader.epub

import androidx.compose.ui.graphics.Color
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.shared.reader.ReaderBackgroundColor
import app.koyomi.shared.reader.ReaderTextColor

internal class EpubTextPalette(private val colors: Map<ReaderTextColor, Color>) {
    val choices = colors.keys.toList()
    fun selected(value: ReaderTextColor) = if (value in colors) value else choices.first()
    fun color(value: ReaderTextColor) = colors.getValue(selected(value))
}

private val lightText = EpubTextPalette(
    mapOf(
        ReaderTextColor.Primary to KoyomiColors.ReaderText,
        ReaderTextColor.Secondary to KoyomiColors.FgSecondary,
        ReaderTextColor.Tertiary to KoyomiColors.FgTertiary,
    ),
)

private val darkText = EpubTextPalette(
    mapOf(
        ReaderTextColor.White to KoyomiColors.Surface,
        ReaderTextColor.Secondary to KoyomiColors.BorderStrong,
        ReaderTextColor.Tertiary to KoyomiColors.ReaderTextMutedDark,
    ),
)

internal fun ReaderBackgroundColor.textPalette() = if (this == ReaderBackgroundColor.Dark) darkText else lightText
