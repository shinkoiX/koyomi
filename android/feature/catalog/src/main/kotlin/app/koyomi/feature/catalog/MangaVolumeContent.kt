package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.DoneAll
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiCoverPalette

@Composable
internal fun MangaVolumeCoverGrid(
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSelectVolume: (String) -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
) {
    val sortedVolumes = volumes.sortedBy(CatalogChapter::order)
    BoxWithConstraints {
        val columns = when {
            maxWidth >= 976.dp -> 5
            maxWidth >= 720.dp -> 4
            maxWidth >= 592.dp -> 3
            else -> 2
        }
        val gap = 16.dp
        val itemWidth = (maxWidth - gap * (columns - 1)) / columns
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(gap),
            verticalArrangement = Arrangement.spacedBy(24.dp),
            maxItemsInEachRow = columns,
        ) {
            sortedVolumes.forEach { volume ->
                MangaVolumeCoverCard(
                    volume = volume,
                    volumes = sortedVolumes,
                    isMutationPending = isMutationPending,
                    onSelect = { onSelectVolume(volume.id) },
                    onSetCompleted = onSetCompleted,
                    modifier = Modifier.width(itemWidth),
                )
            }
        }
    }
}

@Composable
private fun MangaVolumeCoverCard(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSelect: () -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        KoyomiBookCover(
            title = volume.title,
            palette = volumeCoverPalette(volume.order),
            coverUrl = volume.coverThumbnailUrl,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f)
                .clickable(onClick = onSelect),
        ) {
            if (volume.isCompleted) {
                KoyomiCompletionBadge(
                    isCompleted = true,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(10.dp),
                )
            }
            VolumeActionMenu(
                volume = volume,
                volumes = volumes,
                isMutationPending = isMutationPending,
                onSetCompleted = onSetCompleted,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(10.dp),
            )
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClick = onSelect)
                .padding(top = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.Top,
        ) {
            Text(
                text = volume.title,
                modifier = Modifier.weight(1f),
                color = KoyomiColors.FgPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            volume.pageCount?.let { pageCount ->
                Text(
                    text = pluralStringResource(
                        R.plurals.catalog_page_count,
                        pageCount,
                        pageCount,
                    ),
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                )
            }
        }
    }
}

@Composable
internal fun MangaVolumeListRow(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSelect: () -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .clickable(onClick = onSelect)
            .padding(start = 16.dp, top = 6.dp, bottom = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (volume.isCompleted) {
            KoyomiCompletionBadge(
                isCompleted = true,
                modifier = Modifier.size(24.dp),
            )
        }
        Text(
            text = volume.title,
            modifier = Modifier.weight(1f),
            color = KoyomiColors.FgPrimary,
            fontSize = 16.sp,
            fontWeight = FontWeight.Medium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        volume.pageCount?.let { pageCount ->
            Text(
                text = pluralStringResource(
                    R.plurals.catalog_page_count,
                    pageCount,
                    pageCount,
                ),
                color = KoyomiColors.FgSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }
        VolumeActionMenu(
            volume = volume,
            volumes = volumes,
            isMutationPending = isMutationPending,
            onSetCompleted = onSetCompleted,
        )
    }
}

@Composable
private fun VolumeActionMenu(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember { mutableStateOf(false) }
    val volumeIndex = volumes.indexOfFirst { it.id == volume.id }
    val throughVolumes = volumes.take(volumeIndex + 1)

    Box(modifier = modifier) {
        IconButton(
            onClick = { expanded = true },
            enabled = !isMutationPending,
            modifier = Modifier
                .size(32.dp)
                .background(KoyomiColors.Surface.copy(alpha = 0.94f), CircleShape)
                .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        ) {
            Icon(
                imageVector = Icons.Outlined.MoreHoriz,
                contentDescription = stringResource(
                    R.string.catalog_volume_actions_for,
                    volume.title,
                ),
                modifier = Modifier.size(16.dp),
                tint = KoyomiColors.FgSecondary,
            )
        }
        DropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
        ) {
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
                    expanded = false
                    onSetCompleted(volume.id, !volume.isCompleted, false)
                },
            )
            VolumeMenuItem(
                label = stringResource(R.string.catalog_mark_through_volume_read),
                icon = Icons.Outlined.DoneAll,
                enabled = !isMutationPending && throughVolumes.any { !it.isCompleted },
                onClick = {
                    expanded = false
                    onSetCompleted(volume.id, true, true)
                },
            )
            if (throughVolumes.any(CatalogChapter::isCompleted)) {
                VolumeMenuItem(
                    label = stringResource(R.string.catalog_mark_through_volume_unread),
                    icon = Icons.Outlined.RadioButtonUnchecked,
                    enabled = !isMutationPending,
                    onClick = {
                        expanded = false
                        onSetCompleted(volume.id, false, true)
                    },
                )
            }
        }
    }
}

@Composable
private fun VolumeMenuItem(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    DropdownMenuItem(
        text = {
            Text(
                text = label,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
        },
        onClick = onClick,
        enabled = enabled,
        leadingIcon = {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(16.dp),
            )
        },
    )
}

private fun volumeCoverPalette(order: Int): KoyomiCoverPalette {
    val palettes = KoyomiCoverPalette.entries
    return palettes[order.and(Int.MAX_VALUE) % palettes.size]
}
