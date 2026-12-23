package app.koyomi.feature.catalog

import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.DoneAll
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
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
import androidx.compose.ui.semantics.Role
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
                MangaVolumeItem(
                    volume = volume,
                    volumes = sortedVolumes,
                    isMutationPending = isMutationPending,
                    onSelect = { onSelectVolume(volume.id) },
                    onSetCompleted = onSetCompleted,
                    modifier = Modifier.width(itemWidth),
                ) {
                    MangaVolumeCoverCard(volume)
                }
            }
        }
    }
}

@Composable
private fun MangaVolumeCoverCard(volume: CatalogChapter) {
    Column {
        KoyomiBookCover(
            title = volume.title,
            palette = volumeCoverPalette(volume.order),
            coverUrl = volume.coverThumbnailUrl,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f),
        ) {
            if (volume.isCompleted) {
                KoyomiCompletionBadge(
                    isCompleted = true,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(10.dp),
                )
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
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
            VolumePageCount(volume.pageCount)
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
    MangaVolumeItem(
        volume = volume,
        volumes = volumes,
        isMutationPending = isMutationPending,
        onSelect = onSelect,
        onSetCompleted = onSetCompleted,
        modifier = modifier,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .padding(horizontal = 16.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (volume.isCompleted) {
                KoyomiCompletionBadge(modifier = Modifier.size(24.dp))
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
            VolumePageCount(volume.pageCount)
        }
    }
}

@Composable
private fun VolumePageCount(pageCount: Int?) {
    if (pageCount == null) return
    Text(
        text = pluralStringResource(R.plurals.catalog_page_count, pageCount, pageCount),
        color = KoyomiColors.FgSecondary,
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
    )
}

@Composable
private fun MangaVolumeItem(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSelect: () -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    var expanded by remember(volume.id) { mutableStateOf(false) }
    Box(
        modifier = modifier.combinedClickable(
            role = Role.Button,
            onClick = onSelect,
            onLongClickLabel = stringResource(R.string.catalog_volume_actions_for, volume.title),
            onLongClick = { if (!isMutationPending) expanded = true },
        ),
    ) {
        content()
        DropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
        ) {
            val throughVolumes = volumes.take(volumes.indexOfFirst { it.id == volume.id } + 1)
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
