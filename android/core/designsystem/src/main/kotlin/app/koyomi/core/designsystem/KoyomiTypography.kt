package app.koyomi.core.designsystem

import androidx.compose.material3.Typography
import androidx.compose.ui.graphics.Color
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
    color: Color = Color.Unspecified,
) = TextStyle(
    color = color,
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
        color = KoyomiColors.FgPrimary,
    ),
    headlineMedium = webTextStyle(
        fontSize = KoyomiFontSizes.ScreenTitle,
        lineHeight = 36.sp,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.75).sp,
        color = KoyomiColors.FgPrimary,
    ),
    headlineSmall = webTextStyle(
        fontSize = 24.sp,
        lineHeight = 32.sp,
        fontWeight = FontWeight.Bold,
        color = KoyomiColors.FgPrimary,
    ),
    titleLarge = webTextStyle(
        fontSize = KoyomiFontSizes.Title,
        lineHeight = 28.sp,
        fontWeight = FontWeight.Bold,
        color = KoyomiColors.FgPrimary,
    ),
    titleMedium = webTextStyle(
        fontSize = KoyomiFontSizes.Body,
        lineHeight = 24.sp,
        fontWeight = FontWeight.SemiBold,
        color = KoyomiColors.FgPrimary,
    ),
    titleSmall = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        fontWeight = FontWeight.Bold,
        color = KoyomiColors.FgPrimary,
    ),
    bodyLarge = webTextStyle(
        fontSize = KoyomiFontSizes.Body,
        lineHeight = 24.sp,
        color = KoyomiColors.FgPrimary,
    ),
    bodyMedium = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        color = KoyomiColors.FgSecondary,
    ),
    bodySmall = webTextStyle(
        fontSize = KoyomiFontSizes.Caption,
        lineHeight = 16.sp,
        color = KoyomiColors.FgSecondary,
    ),
    labelLarge = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        fontWeight = FontWeight.SemiBold,
        color = KoyomiColors.FgSecondary,
    ),
    labelMedium = webTextStyle(
        fontSize = KoyomiFontSizes.BodySmall,
        lineHeight = 20.sp,
        fontWeight = FontWeight.SemiBold,
        color = KoyomiColors.FgSecondary,
    ),
    labelSmall = webTextStyle(
        fontSize = KoyomiFontSizes.Caption,
        lineHeight = 16.sp,
        fontWeight = FontWeight.Medium,
        color = KoyomiColors.FgTertiary,
    ),
)

internal val KoyomiLegacyReaderTypography = Typography(
    headlineMedium = TextStyle(
        color = KoyomiColors.FgPrimary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.ScreenTitle,
        fontWeight = FontWeight.Bold,
        letterSpacing = (-0.5).sp,
    ),
    titleLarge = TextStyle(
        color = KoyomiColors.FgPrimary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.Title,
        fontWeight = FontWeight.Bold,
    ),
    titleSmall = TextStyle(
        color = KoyomiColors.FgPrimary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.BodySmall,
        fontWeight = FontWeight.Bold,
    ),
    bodyLarge = TextStyle(
        color = KoyomiColors.FgPrimary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.Body,
    ),
    bodyMedium = TextStyle(
        color = KoyomiColors.FgSecondary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.BodySmall,
    ),
    labelMedium = TextStyle(
        color = KoyomiColors.FgSecondary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.BodySmall,
        fontWeight = FontWeight.SemiBold,
    ),
    labelSmall = TextStyle(
        color = KoyomiColors.FgTertiary,
        fontFamily = FontFamily.SansSerif,
        fontSize = KoyomiFontSizes.Caption,
        fontWeight = FontWeight.Medium,
    ),
)
