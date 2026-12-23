package app.koyomi.feature.catalog

import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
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
import app.koyomi.core.designsystem.KoyomiRatios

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
    var view by rememberSaveable { mutableStateOf(BookContentView.Covers) }
    val list = view == BookContentView.List
    val width = if (list) 220.dp else if (isWide) 128.dp else 96.dp
    Column {
        HorizontalDivider(color = KoyomiColors.BorderSubtle)
        Row(
            modifier = Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = stringResource(R.string.catalog_more_in_series),
                modifier = Modifier.weight(1f),
                fontSize = 17.sp,
                fontWeight = FontWeight.Bold,
                color = KoyomiColors.FgPrimary,
            )
            BookContentViewToggle(view) { view = it }
        }
        LazyRow(horizontalArrangement = Arrangement.spacedBy(if (isWide) 20.dp else 12.dp)) {
            items(detail.siblings, key = { it.id }) { volume ->
                MangaVolumeItem(
                    volume = volume,
                    volumes = volumes,
                    menuOpacity = if (list) KoyomiRatios.VolumeMenuListOpacity else KoyomiRatios.VolumeMenuGridOpacity,
                    isMutationPending = isMutationPending,
                    onSelect = { onSelectVolume(volume.id) },
                    onSetCompleted = onSetCompleted,
                    modifier = Modifier.width(width),
                ) {
                    SeriesCover(volume.title, volume.coverThumbnailUrl, list, volume)
                }
            }
            items(detail.related, key = { it.id }) { book ->
                Box(Modifier.width(width).clickable { onSelectBook(book.id) }) {
                    SeriesCover(book.title, book.coverThumbnailUrl, list, position = book.position)
                }
            }
        }
    }
}

@Composable
private fun SeriesCover(
    title: String,
    url: String,
    list: Boolean,
    volume: CatalogChapter? = null,
    position: Double? = null,
) {
    val cover: @Composable () -> Unit = {
        KoyomiBookCover(
            title = title,
            palette = volumeCoverPalette(volume?.order ?: title.hashCode()),
            coverUrl = url,
            modifier = (if (list) Modifier.width(48.dp) else Modifier.fillMaxWidth()).aspectRatio(2f / 3f),
        ) {
            if (volume?.isCompleted == true) {
                KoyomiCompletionBadge(modifier = Modifier.align(Alignment.TopStart).padding(4.dp))
            }
        }
    }
    val label: @Composable () -> Unit = {
        Column {
            val volumeLabel = position?.let {
                stringResource(R.string.catalog_volume_label, it.toString().removeSuffix(".0"))
            }
            Text(
                text = volumeLabel ?: title,
                color = KoyomiColors.FgPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (list && volumeLabel != null) {
                Text(
                    text = title,
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            VolumePageCount(volume?.pageCount)
        }
    }
    if (list) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            cover()
            label()
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            cover()
            label()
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
    menuOpacity: Float,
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
            menuOpacity = menuOpacity,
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
