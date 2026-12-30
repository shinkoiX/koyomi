package app.koyomi.feature.reader

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.defaultBookCoverPalette
import app.koyomi.core.designsystem.volumeLabel
import app.koyomi.shared.reader.ReaderSeriesVolumeItem

@Composable
internal fun ReaderVolumeList(
    volumes: List<ReaderSeriesVolumeItem>,
    onSelectVolume: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val activeIndex = volumes.indexOfFirst { it.isActive }.coerceAtLeast(0)
    val listState = rememberLazyListState(initialFirstVisibleItemIndex = activeIndex)

    LazyColumn(
        state = listState,
        modifier = modifier.navigationBarsPadding(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        items(volumes, key = { it.id }) { volume ->
            ReaderVolumeRow(
                volume = volume,
                onClick = { onSelectVolume(volume.id) },
            )
        }
    }
}

@Composable
private fun ReaderVolumeRow(
    volume: ReaderSeriesVolumeItem,
    onClick: () -> Unit,
) {
    val primaryTitle = volume.volumeNumber?.let { volumeLabel(it) }
        ?: volume.volumeSubtitle?.takeIf { it.isNotBlank() }
        ?: volume.title
    val subtitle = volume.volumeSubtitle?.takeIf { volume.volumeNumber != null && it.isNotBlank() }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(
                color = if (volume.isActive) KoyomiColors.AccentSoft else KoyomiColors.Surface,
                shape = RoundedCornerShape(12.dp),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (!volume.coverThumbnail.isNullOrBlank()) {
            KoyomiBookCover(
                title = volume.title,
                palette = defaultBookCoverPalette(volume.title),
                coverUrl = volume.coverThumbnail.orEmpty(),
                showTitle = false,
                cornerRadius = 6.dp,
                modifier = Modifier
                    .width(36.dp)
                    .aspectRatio(2f / 3f),
            )
        }
        Column(modifier = Modifier.weight(1f)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = primaryTitle,
                    modifier = Modifier.weight(1f, fill = false),
                    color = if (volume.isActive) KoyomiColors.Accent else KoyomiColors.FgPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (volume.isActive) {
                    Text(
                        text = stringResource(R.string.reader_current),
                        modifier = Modifier
                            .background(
                                color = KoyomiColors.Surface,
                                shape = RoundedCornerShape(999.dp),
                            )
                            .padding(horizontal = 8.dp, vertical = 2.dp),
                        color = KoyomiColors.AccentStrong,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                    )
                }
            }
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    modifier = Modifier.padding(top = 2.dp),
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        volume.pageCount?.let { pageCount ->
            Text(
                text = stringResource(R.string.reader_page_count, pageCount),
                color = KoyomiColors.FgSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}
