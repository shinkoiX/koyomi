package app.koyomi.feature.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Devices
import androidx.compose.material.icons.outlined.DragHandle
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Palette
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiTextStyles

@Composable
internal fun SettingsSidebar(
    activePanel: SettingsPanel,
    unreadCount: Int,
    onSelectPanel: (SettingsPanel) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        Text(
            text = stringResource(R.string.settings_title),
            modifier = Modifier.padding(horizontal = 16.dp),
            color = KoyomiColors.FgPrimary,
            style = KoyomiTextStyles.Title2Xl,
        )
        Spacer(Modifier.size(24.dp))
        SettingsPanel.entries
            .filterNot(SettingsPanel::isDeviceSpecific)
            .forEach { panel ->
                SettingsNavigationItem(
                    panel = panel,
                    selected = activePanel == panel,
                    badgeCount = if (panel == SettingsPanel.Notifications) unreadCount else 0,
                    onClick = { onSelectPanel(panel) },
                )
            }

        Text(
            text = stringResource(R.string.settings_this_device),
            modifier = Modifier.padding(start = 16.dp, top = 24.dp, bottom = 8.dp),
            color = KoyomiColors.FgTertiary,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
        )
        SettingsPanel.entries
            .filter(SettingsPanel::isDeviceSpecific)
            .forEach { panel ->
                SettingsNavigationItem(
                    panel = panel,
                    selected = activePanel == panel,
                    onClick = { onSelectPanel(panel) },
                )
            }
    }
}

@Composable
private fun SettingsNavigationItem(
    panel: SettingsPanel,
    selected: Boolean,
    onClick: () -> Unit,
    badgeCount: Int = 0,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp)
            .background(
                color = if (selected) KoyomiColors.AccentSoft else KoyomiColors.Surface,
                shape = RoundedCornerShape(KoyomiRadii.Control),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = panel.icon(),
            contentDescription = null,
            modifier = Modifier.size(20.dp),
            tint = if (selected) KoyomiColors.Accent else KoyomiColors.FgSecondary,
        )
        Text(
            text = panel.localizedLabel(),
            color = if (selected) KoyomiColors.Accent else KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
        if (badgeCount > 0) {
            Spacer(Modifier.weight(1f))
            Text(
                text = if (badgeCount > 99) "99+" else badgeCount.toString(),
                modifier = Modifier
                    .background(KoyomiColors.Accent, RoundedCornerShape(999.dp))
                    .padding(horizontal = 8.dp, vertical = 2.dp),
                color = KoyomiColors.Surface,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }
}

@Composable
private fun SettingsPanel.localizedLabel(): String = stringResource(
    when (this) {
        SettingsPanel.Theme -> R.string.settings_theme
        SettingsPanel.Reading -> R.string.settings_reading
        SettingsPanel.Menu -> R.string.settings_menu
        SettingsPanel.User -> R.string.settings_user_profile
        SettingsPanel.Notifications -> R.string.settings_notifications
        SettingsPanel.Connection -> R.string.settings_connection
        SettingsPanel.Device -> R.string.settings_device_settings
    },
)

private fun SettingsPanel.icon(): ImageVector = when (this) {
    SettingsPanel.Theme -> Icons.Outlined.Palette
    SettingsPanel.Reading -> Icons.Outlined.MenuBook
    SettingsPanel.Menu -> Icons.Outlined.DragHandle
    SettingsPanel.User -> Icons.Outlined.Person
    SettingsPanel.Notifications -> Icons.Outlined.Notifications
    SettingsPanel.Connection -> Icons.Outlined.Link
    SettingsPanel.Device -> Icons.Outlined.Devices
}
