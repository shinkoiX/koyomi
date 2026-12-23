package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.KoyomiBookCaption
import app.koyomi.core.designsystem.VolumeInfo
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiCoverPalette

@Composable
internal fun SeriesShelf(
    detail: BookSeries,
    isWide: Boolean,
    isMutationPending: Boolean,
    onSelectVolume: (String) -> Unit,
    onSelectBook: (String) -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
) {
    val width = if (isWide) 128.dp else 96.dp
    val gap = if (isWide) 20.dp else 12.dp
    Column {
        HorizontalDivider(color = KoyomiColors.BorderSubtle)
        Text(
            text = stringResource(R.string.catalog_series),
            modifier = Modifier.padding(top = 20.dp, bottom = 16.dp),
            fontSize = 17.sp,
            fontWeight = FontWeight.Bold,
            color = KoyomiColors.FgPrimary,
        )
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val visibleCount = ((maxWidth + gap) / (width + gap)).toInt()
            key(detail.currentIndex, visibleCount) {
                val state = rememberLazyListState(
                    initialFirstVisibleItemIndex = detail.firstVisibleIndex(visibleCount),
                )
                LazyRow(state = state, horizontalArrangement = Arrangement.spacedBy(gap)) {
                    itemsIndexed(detail.volumes, key = { _, item -> item.id }) { index, volume ->
                        MangaVolumeCard(
                            volume = volume,
                            volumes = detail.volumes,
                            isMutationPending = isMutationPending,
                            onSelect = onSelectVolume,
                            onSetCompleted = onSetCompleted,
                            current = index == detail.currentIndex,
                            modifier = Modifier.width(width),
                        )
                    }
                    itemsIndexed(detail.related, key = { _, item -> item.id }) { index, book ->
                        val current = index == detail.currentIndex
                        Box(
                            Modifier.width(width).semantics { selected = current }
                                .clickable(enabled = !current) { onSelectBook(book.id) },
                        ) {
                            SeriesCover(book.title, book.coverThumbnailUrl, current, info = book.volume)
                        }
                    }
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
    current: Boolean = false,
    seriesTitle: String? = null,
) {
    MangaVolumeItem(
        volume = volume,
        volumes = volumes,
        isMutationPending = isMutationPending,
        onSelect = { if (!current) onSelect(volume.id) },
        onSetCompleted = onSetCompleted,
        modifier = if (current) modifier.semantics { selected = true } else modifier,
    ) {
        SeriesCover(
            title = volume.title,
            url = volume.coverThumbnailUrl,
            current = current,
            volume = volume,
            seriesTitle = seriesTitle?.let { volume.bookTitle ?: it },
        )
    }
}

@Composable
private fun SeriesCover(
    title: String,
    url: String,
    current: Boolean,
    volume: CatalogChapter? = null,
    info: VolumeInfo? = volume?.volume,
    seriesTitle: String? = null,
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
        KoyomiBookCaption(
            title = title,
            info = info,
            compact = seriesTitle == null,
            current = current,
            seriesTitle = seriesTitle,
            detail = volume?.pageCount?.let { pluralStringResource(R.plurals.catalog_page_count, it, it) },
        )
    }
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
