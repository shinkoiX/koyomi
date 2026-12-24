package app.koyomi.core.designsystem

import androidx.compose.material3.Typography
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp

private val WebLineHeightStyle = LineHeightStyle(
    alignment = LineHeightStyle.Alignment.Center,
    trim = LineHeightStyle.Trim.None,
)

private val WebPlatformTextStyle = PlatformTextStyle(
    includeFontPadding = false,
)

private fun webTextStyle(
    fontSize: TextUnit,
    lineHeight: TextUnit,
    fontWeight: FontWeight = FontWeight.Normal,
    letterSpacing: TextUnit = 0.sp,
) = TextStyle(
    fontFamily = FontFamily.SansSerif,
    fontSize = fontSize,
    fontWeight = fontWeight,
    letterSpacing = letterSpacing,
    lineHeight = lineHeight,
    lineHeightStyle = WebLineHeightStyle,
    platformStyle = WebPlatformTextStyle,
)

object KoyomiTextStyles {
    val BrandHeader = webTextStyle(
        fontSize = 20.sp,
        lineHeight = 28.sp,
        fontWeight = FontWeight.ExtraBold,
        letterSpacing = (-1).sp,
    )

    val BrandDisplay = webTextStyle(
        fontSize = 48.sp,
        lineHeight = 48.sp,
        fontWeight = FontWeight.ExtraBold,
        letterSpacing = (-1.2).sp,
    )

    val DetailTitle = webTextStyle(
        fontSize = 30.sp,
        lineHeight = 36.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.75).sp,
    )

    val DetailTitleWide = webTextStyle(
        fontSize = 36.sp,
        lineHeight = 40.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.9).sp,
    )

    val Title2Xl = webTextStyle(
        fontSize = 24.sp,
        lineHeight = 32.sp,
        fontWeight = FontWeight.Bold,
    )

    val TextLg = webTextStyle(
        fontSize = 18.sp,
        lineHeight = 28.sp,
    )
}

// Inherit content color from the surrounding surface, including filled and disabled buttons.
internal val KoyomiAppTypography = Typography(
    displayLarge = webTextStyle(
        fontSize = 57.sp,
        lineHeight = 64.sp,
        fontWeight = FontWeight.Bold,
    ),
    displayMedium = webTextStyle(
        fontSize = 45.sp,
        lineHeight = 52.sp,
        fontWeight = FontWeight.Bold,
    ),
    displaySmall = webTextStyle(
        fontSize = 36.sp,
        lineHeight = 40.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.9).sp,
    ),
    headlineLarge = webTextStyle(
        fontSize = 32.sp,
        lineHeight = 40.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.8).sp,
    ),
    headlineMedium = webTextStyle(
        fontSize = KoyomiFontSizes.ScreenTitle,
        lineHeight = 36.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.75).sp,
    ),
    headlineSmall = webTextStyle(
        fontSize = 24.sp,
        lineHeight = 32.sp,
        fontWeight = FontWeight.Bold,
    ),
    titleLarge = webTextStyle(
        fontSize = KoyomiFontSizes.Title,
        lineHeight = 28.sp,
        fontWeight = FontWeight.Bold,
    ),
    titleMedium = webTextStyle(
        fontSize = KoyomiFontSizes.Body,
        lineHeight = 24.sp,
        fontWeight = FontWeight.SemiBold,
    ),
    titleSmall = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        fontWeight = FontWeight.Bold,
    ),
    bodyLarge = webTextStyle(
        fontSize = KoyomiFontSizes.Body,
        lineHeight = 24.sp,
    ),
    bodyMedium = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
    ),
    bodySmall = webTextStyle(
        fontSize = KoyomiFontSizes.Caption,
        lineHeight = 16.sp,
    ),
    labelLarge = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        fontWeight = FontWeight.SemiBold,
    ),
    labelMedium = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        fontWeight = FontWeight.SemiBold,
    ),
    labelSmall = webTextStyle(
        fontSize = KoyomiFontSizes.Caption,
        lineHeight = 16.sp,
        fontWeight = FontWeight.Medium,
    ),
)

internal val KoyomiLegacyReaderTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.ScreenTitle,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.5).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.Title,
        fontWeight = FontWeight.Bold,
    ),
    titleSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.BodySmall,
        fontWeight = FontWeight.Bold,
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.Body,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.BodySmall,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.BodySmall,
        fontWeight = FontWeight.SemiBold,
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.Caption,
        fontWeight = FontWeight.Medium,
    ),
)
