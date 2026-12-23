package app.koyomi.feature.catalog

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.DoneAll
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiRatios
import app.koyomi.core.designsystem.KoyomiSizes

@Composable
internal fun MangaVolumeActionMenu(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    expanded: Boolean,
    isMutationPending: Boolean,
    onDismiss: () -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
) {
    DropdownMenu(
        expanded = expanded,
        onDismissRequest = onDismiss,
        modifier = Modifier
            .width(KoyomiSizes.VolumeMenuWidth)
            .volumeMenuSurface(KoyomiRatios.VolumeMenuGridOpacity),
        shape = RoundedCornerShape(KoyomiRadii.Panel),
        containerColor = Color.Transparent,
        tonalElevation = 0.dp,
        shadowElevation = 8.dp,
        border = BorderStroke(0.5.dp, KoyomiColors.BorderStrong.copy(alpha = 0.66f)),
    ) {
        val batch = volumeBatch(volumes, volume.id)
        VolumeMenuItem(
            label = if (volume.isCompleted) {
                stringResource(R.string.catalog_mark_volume_unread)
            } else {
                stringResource(R.string.catalog_mark_volume_read)
            },
            icon = if (volume.isCompleted) {
                Icons.Outlined.RadioButtonUnchecked
            } else {
                Icons.Outlined.Check
            },
            enabled = !isMutationPending,
            onClick = {
                onDismiss()
                onSetCompleted(volume.id, !volume.isCompleted, false)
            },
        )
        if (batch != null) {
            VolumeMenuDivider()
            VolumeMenuItem(
                label = batch.range?.let { stringResource(R.string.catalog_mark_range_read, it) }
                    ?: stringResource(R.string.catalog_mark_count_read, batch.count),
                icon = Icons.Outlined.DoneAll,
                enabled = !isMutationPending && batch.canMark,
                onClick = {
                    onDismiss()
                    onSetCompleted(volume.id, true, true)
                },
            )
        }
        if (batch?.canClear == true) {
            VolumeMenuDivider()
            VolumeMenuItem(
                label = batch.range?.let { stringResource(R.string.catalog_mark_range_unread, it) }
                    ?: stringResource(R.string.catalog_mark_count_unread, batch.count),
                icon = Icons.Outlined.RadioButtonUnchecked,
                enabled = !isMutationPending,
                onClick = {
                    onDismiss()
                    onSetCompleted(volume.id, false, true)
                },
            )
        }
    }
}

@Composable
private fun VolumeMenuItem(
    label: String,
    icon: ImageVector,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    val alpha = if (enabled) 1f else 0.4f
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .heightIn(min = 48.dp)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(modifier = Modifier.size(KoyomiSizes.IconDefault), contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(19.dp),
                tint = KoyomiColors.MenuIcon.copy(alpha = alpha),
            )
        }
        Text(
            text = label,
            color = KoyomiColors.MenuText.copy(alpha = alpha),
            fontSize = 14.sp,
            lineHeight = 20.sp,
            fontWeight = FontWeight.Medium,
            style = LocalTextStyle.current.copy(lineBreak = LineBreak.Heading),
        )
    }
}

@Composable
private fun VolumeMenuDivider() {
    HorizontalDivider(
        modifier = Modifier.padding(start = 48.dp, end = 16.dp),
        color = KoyomiColors.BorderStrong.copy(alpha = KoyomiRatios.VolumeMenuDividerOpacity),
    )
}
