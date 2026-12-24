package app.koyomi.core.designsystem

import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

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

@Composable
fun koyomiButtonColors(container: Color = KoyomiColors.FgPrimary) = ButtonDefaults.buttonColors(
    containerColor = container,
    contentColor = KoyomiColors.Surface,
    disabledContainerColor = KoyomiColors.SurfaceMuted,
    disabledContentColor = KoyomiColors.FgTertiary,
)

@Composable
fun KoyomiTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = KoyomiLightColors,
        typography = KoyomiAppTypography,
        content = content,
    )
}

@Composable
fun KoyomiReaderTextTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = MaterialTheme.colorScheme,
        shapes = MaterialTheme.shapes,
        typography = KoyomiLegacyReaderTypography,
        content = content,
    )
}
