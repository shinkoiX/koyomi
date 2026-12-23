package app.koyomi.feature.catalog

import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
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
internal fun SeriesShelf(
    detail: BookSeries,
    volumes: List<CatalogChapter>,
    isWide: Boolean,
    isMutationPending: Boolean,
    onSelectVolume: (String) -> Unit,
    onSelectBook: (String) -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
) {
    val width = if (isWide) 128.dp else 96.dp
    Column {
        HorizontalDivider(color = KoyomiColors.BorderSubtle)
        Text(
            text = stringResource(R.string.catalog_more_in_series),
            modifier = Modifier.padding(top = 20.dp, bottom = 16.dp),
            fontSize = 17.sp,
            fontWeight = FontWeight.Bold,
            color = KoyomiColors.FgPrimary,
        )
        LazyRow(horizontalArrangement = Arrangement.spacedBy(if (isWide) 20.dp else 12.dp)) {
            items(detail.siblings, key = { it.id }) { volume ->
                MangaVolumeCard(
                    volume = volume,
                    volumes = volumes,
                    isMutationPending = isMutationPending,
                    onSelect = onSelectVolume,
                    onSetCompleted = onSetCompleted,
                    modifier = Modifier.width(width),
                )
            }
            items(detail.related, key = { it.id }) { book ->
                Box(Modifier.width(width).clickable { onSelectBook(book.id) }) {
                    SeriesCover(book.title, book.coverThumbnailUrl, position = book.position)
                }
            }
        }
    }
}

@Composable
internal fun MangaVolumeCard(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSelect: (String) -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    MangaVolumeItem(
        volume = volume,
        volumes = volumes,
        isMutationPending = isMutationPending,
        onSelect = { onSelect(volume.id) },
        onSetCompleted = onSetCompleted,
        modifier = modifier,
    ) {
        SeriesCover(volume.title, volume.coverThumbnailUrl, volume = volume)
    }
}

@Composable
private fun SeriesCover(
    title: String,
    url: String,
    volume: CatalogChapter? = null,
    position: Double? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        KoyomiBookCover(
            title = title,
            palette = volumeCoverPalette(volume?.order ?: title.hashCode()),
            coverUrl = url,
            modifier = Modifier.fillMaxWidth().aspectRatio(2f / 3f),
        ) {
            if (volume?.isCompleted == true) {
                KoyomiCompletionBadge(modifier = Modifier.align(Alignment.TopStart).padding(4.dp))
            }
        }
        Column {
            Text(
                text = position?.let {
                    stringResource(R.string.catalog_volume_label, it.toString().removeSuffix(".0"))
                } ?: title,
                color = KoyomiColors.FgPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            VolumePageCount(volume?.pageCount)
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
internal fun MangaVolumeItem(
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
        MangaVolumeActionMenu(
            volume = volume,
            volumes = volumes,
            expanded = expanded,
            isMutationPending = isMutationPending,
            onDismiss = { expanded = false },
            onSetCompleted = onSetCompleted,
        )
    }
}

private fun volumeCoverPalette(order: Int): KoyomiCoverPalette {
    val palettes = KoyomiCoverPalette.entries
    return palettes[order.and(Int.MAX_VALUE) % palettes.size]
}
