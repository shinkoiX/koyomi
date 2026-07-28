package app.koyomi.feature.settings

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.LibraryBooks
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.RssFeed
import androidx.compose.material.icons.outlined.Storage
import androidx.compose.material.icons.outlined.Upload
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

@Composable
internal fun NotificationsPanel(
    state: NotificationsUiState,
    onRefresh: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            SettingsPanelTitle(stringResource(R.string.settings_notifications))
            Text(
                text = stringResource(R.string.settings_notifications_description),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
            )
        }
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            NotificationActionButton(
                label = stringResource(R.string.settings_retry),
                icon = Icons.Outlined.Refresh,
                enabled = !state.isLoading,
                onClick = onRefresh,
            )
        }
        state.errorMessage?.let { InlineNotificationNotice(it) }
        NotificationInbox(state = state)
    }
}

@Composable
private fun NotificationActionButton(
    label: String,
    icon: ImageVector,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(KoyomiRadii.Control),
        border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
    ) {
        Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp))
        Spacer(Modifier.size(8.dp))
        Text(label, fontSize = 14.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun NotificationInbox(
    state: NotificationsUiState,
) {
    Surface(
        shape = RoundedCornerShape(KoyomiRadii.Panel),
        color = KoyomiColors.Surface,
        border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(KoyomiColors.SurfaceMuted)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    Icons.Outlined.Notifications,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                    tint = KoyomiColors.FgTertiary,
                )
                Spacer(Modifier.size(8.dp))
                Text(
                    text = stringResource(R.string.settings_inbox),
                    modifier = Modifier.weight(1f),
                    color = KoyomiColors.FgPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium,
                )
                Text(
                    text = pluralStringResource(
                        R.plurals.settings_unread_count,
                        state.unreadCount,
                        state.unreadCount,
                    ),
                    modifier = Modifier
                        .background(KoyomiColors.Surface, RoundedCornerShape(999.dp))
                        .padding(horizontal = 12.dp, vertical = 4.dp),
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
            when {
                state.isLoading -> NotificationLoadingState()
                state.notifications.isEmpty() -> NotificationEmptyState()
                else -> state.notifications.forEachIndexed { index, notification ->
                    NotificationRow(
                        notification = notification,
                    )
                    if (index != state.notifications.lastIndex) {
                        HorizontalDivider(color = KoyomiColors.BorderSubtle)
                    }
                }
            }
        }
    }
}

@Composable
private fun NotificationLoadingState() {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(40.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
        Spacer(Modifier.size(12.dp))
        Text(
            stringResource(R.string.settings_loading_notifications),
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
        )
    }
}

@Composable
private fun NotificationEmptyState() {
    Box(modifier = Modifier.padding(40.dp), contentAlignment = Alignment.Center) {
        Text(
            text = stringResource(R.string.settings_no_notifications),
            modifier = Modifier
                .fillMaxWidth()
                .background(KoyomiColors.SurfaceMuted, RoundedCornerShape(KoyomiRadii.Panel))
                .padding(horizontal = 16.dp, vertical = 24.dp),
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
        )
    }
}

@Composable
private fun NotificationRow(
    notification: SettingsNotification,
) {
    val unread = notification.readAt.isEmpty()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (unread) KoyomiColors.AccentSoft.copy(alpha = 0.3f) else Color.Transparent)
            .padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        val severity = notificationSeverity(notification.severity)
        Box(
            modifier = Modifier
                .size(40.dp)
                .background(severity.background, RoundedCornerShape(KoyomiRadii.Control)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = notificationIcon(notification.type),
                contentDescription = null,
                modifier = Modifier.size(20.dp),
                tint = severity.foreground,
            )
        }
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = notification.title,
                    modifier = Modifier.weight(1f, fill = false),
                    color = KoyomiColors.FgPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (unread) {
                    Spacer(Modifier.size(8.dp))
                    Text(
                        text = stringResource(R.string.settings_new),
                        modifier = Modifier
                            .background(KoyomiColors.Accent, RoundedCornerShape(999.dp))
                            .padding(horizontal = 8.dp, vertical = 2.dp),
                        color = KoyomiColors.Surface,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            }
            Text(
                text = notification.message,
                modifier = Modifier.padding(top = 4.dp),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = formatNotificationTime(notification.createdAt),
                    color = KoyomiColors.FgTertiary,
                    fontSize = 12.sp,
                )
            }
        }
    }
}

@Composable
private fun InlineNotificationNotice(message: String) {
    Text(
        text = message,
        modifier = Modifier
            .fillMaxWidth()
            .background(KoyomiColors.DangerSoft, RoundedCornerShape(KoyomiRadii.Panel))
            .padding(horizontal = 16.dp, vertical = 12.dp),
        color = KoyomiColors.Danger,
        fontSize = 14.sp,
    )
}

private data class SeverityColors(val background: Color, val foreground: Color)

private fun notificationSeverity(severity: String): SeverityColors = when (severity) {
    "success" -> SeverityColors(KoyomiColors.SuccessSoft, KoyomiColors.Success)
    "error" -> SeverityColors(KoyomiColors.DangerSoft, KoyomiColors.Danger)
    "warning" -> SeverityColors(KoyomiColors.AccentSoft, KoyomiColors.Accent)
    else -> SeverityColors(KoyomiColors.SurfaceMuted, KoyomiColors.FgSecondary)
}

private fun notificationIcon(type: String): ImageVector = when (type) {
    "metadata-scrape" -> Icons.Outlined.Storage
    "shelf-upload" -> Icons.Outlined.Upload
    "tracking-update" -> Icons.Outlined.RssFeed
    else -> Icons.AutoMirrored.Outlined.LibraryBooks
}

private fun formatNotificationTime(value: String): String = runCatching {
    DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT)
        .withZone(ZoneId.systemDefault())
        .format(Instant.parse(value))
}.getOrDefault(value)
