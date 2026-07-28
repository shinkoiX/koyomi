package app.koyomi.core.designsystem

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

private val KoyomiLightColors = lightColorScheme(
    primary = KoyomiColors.FgPrimary,
    onPrimary = KoyomiColors.Surface,
    primaryContainer = KoyomiColors.AccentSoft,
    onPrimaryContainer = KoyomiColors.AccentStrong,
    secondary = KoyomiColors.Accent,
    onSecondary = KoyomiColors.Surface,
    secondaryContainer = KoyomiColors.AccentSoft,
    onSecondaryContainer = KoyomiColors.AccentStrong,
    background = KoyomiColors.Surface,
    onBackground = KoyomiColors.FgPrimary,
    surface = KoyomiColors.Surface,
    onSurface = KoyomiColors.FgPrimary,
    surfaceVariant = KoyomiColors.SurfaceMuted,
    onSurfaceVariant = KoyomiColors.FgSecondary,
    outline = KoyomiColors.BorderStrong,
    outlineVariant = KoyomiColors.BorderSubtle,
    error = KoyomiColors.Danger,
    onError = KoyomiColors.Surface,
    errorContainer = KoyomiColors.DangerSoft,
    onErrorContainer = KoyomiColors.Danger,
)

private val KoyomiTypography = Typography(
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

@Composable
fun KoyomiTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = KoyomiLightColors,
        typography = KoyomiTypography,
        content = content,
    )
}
