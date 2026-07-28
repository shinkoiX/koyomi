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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii

@Composable
internal fun ThemeSettingsPanel(
    selectedTheme: String,
    appVersion: String,
    showCardsInRow: Boolean,
    onSelectTheme: (String) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
        SettingsPanelTitle("Theme Settings")
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text(
                text = "Appearance",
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
        Text(
            text = "Version $appVersion",
            color = KoyomiColors.FgTertiary,
            fontSize = 14.sp,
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
                text = option,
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
        SettingsPanelTitle("User Profile")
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
                Text("Change Avatar", color = KoyomiColors.FgSecondary)
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
            ProfileField(label = "Display Name", value = displayName)
            ProfileField(label = "Email Address", value = "")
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
                text = "Sign out",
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
        fontSize = 24.sp,
        fontWeight = FontWeight.Normal,
    )
}

private val themeOptions = listOf("Light", "Dark", "System")
