package app.koyomi.feature.settings

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiTextStyles

@Composable
internal fun ThemeSettingsPanel(
    selectedTheme: String,
    appVersion: String,
    appUpdate: AppUpdateUiState,
    showCardsInRow: Boolean,
    onSelectTheme: (String) -> Unit,
    onAction: (SettingsAction) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
        SettingsPanelTitle(stringResource(R.string.settings_theme_settings))
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text(
                text = stringResource(R.string.settings_appearance),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
            if (showCardsInRow) {
                Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    themeOptions.forEach { option ->
                        ThemeOption(
                            option = option,
                            selected = option == selectedTheme,
                            onClick = { onSelectTheme(option) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    themeOptions.forEach { option ->
                        ThemeOption(
                            option = option,
                            selected = option == selectedTheme,
                            onClick = { onSelectTheme(option) },
                        )
                    }
                }
            }
        }
        HorizontalDivider(color = KoyomiColors.BorderSubtle)
        AppUpdateSection(
            appVersion = appVersion,
            state = appUpdate,
            onAction = onAction,
        )
    }
}

@Composable
private fun ThemeOption(
    option: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        onClick = onClick,
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(KoyomiRadii.Control),
        color = if (selected) KoyomiColors.AccentSoft else KoyomiColors.Surface,
        border = BorderStroke(
            width = 2.dp,
            color = if (selected) KoyomiColors.Accent else KoyomiColors.BorderSubtle,
        ),
    ) {
        Box(
            modifier = Modifier.padding(16.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = option.localizedThemeName(),
                color = if (selected) KoyomiColors.Accent else KoyomiColors.FgSecondary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
internal fun UserSettingsPanel(
    displayName: String,
    onSignOut: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
        SettingsPanelTitle(stringResource(R.string.settings_user_profile))
        Row(
            horizontalArrangement = Arrangement.spacedBy(24.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .size(80.dp)
                    .background(KoyomiColors.SurfaceMuted, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Person,
                    contentDescription = null,
                    modifier = Modifier.size(32.dp),
                    tint = KoyomiColors.FgTertiary,
                )
            }
            OutlinedButton(
                onClick = {},
                shape = CircleShape,
                border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
            ) {
                Text(
                    stringResource(R.string.settings_change_avatar),
                    color = KoyomiColors.FgSecondary,
                )
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
            ProfileField(
                label = stringResource(R.string.settings_display_name),
                value = displayName,
            )
            ProfileField(
                label = stringResource(R.string.settings_email_address),
                value = "",
            )
        }
        HorizontalDivider(color = KoyomiColors.BorderSubtle)
        TextButton(onClick = onSignOut, shape = CircleShape) {
            Icon(
                imageVector = Icons.AutoMirrored.Outlined.Logout,
                contentDescription = null,
                modifier = Modifier.size(16.dp),
                tint = KoyomiColors.Danger,
            )
            Spacer(Modifier.size(8.dp))
            Text(
                text = stringResource(R.string.settings_sign_out),
                color = KoyomiColors.Danger,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
private fun ProfileField(label: String, value: String) {
    Column {
        Text(
            text = label,
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
        Text(
            text = value,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 4.dp, vertical = 12.dp),
            color = KoyomiColors.FgPrimary,
            fontSize = 16.sp,
        )
        HorizontalDivider(color = KoyomiColors.FgTertiary.copy(alpha = 0.3f))
    }
}

@Composable
internal fun SettingsPanelTitle(title: String) {
    Text(
        text = title,
        color = KoyomiColors.FgPrimary,
        style = KoyomiTextStyles.Title2Xl.copy(fontWeight = FontWeight.Normal),
    )
}

private val themeOptions = listOf("Light", "Dark", "System")

@Composable
private fun String.localizedThemeName(): String = stringResource(
    when (this) {
        "Dark" -> R.string.settings_theme_dark
        "System" -> R.string.settings_theme_system
        else -> R.string.settings_theme_light
    },
)
