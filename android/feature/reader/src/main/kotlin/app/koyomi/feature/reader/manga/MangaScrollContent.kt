package app.koyomi.feature.reader.manga

import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderIcons
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaPageLoadProgress

@Composable
internal fun MangaScrollContent(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    pageProgress: Map<Int, MangaPageLoadProgress>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onSpreadChange: (Int) -> Unit,
    onRetryPage: (Int) -> Unit,
    onImageLongPress: (Int) -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    hasPreviousBook: Boolean,
    hasNextBook: Boolean,
    onToggleReaderUi: () -> Unit,
    onReaderActivity: () -> Unit,
    tablet: Boolean,
    modifier: Modifier = Modifier,
) {
    // The first list item is the previous-volume control.
    val listState = key(state.bookId, state.contentRevision, state.selectedVolumeId, state.spreads) {
        rememberLazyListState(initialFirstVisibleItemIndex = state.spreadIndex + 1)
    }
    var listIndex by remember(listState) { mutableIntStateOf(state.spreadIndex) }
    val reportSpread by rememberUpdatedState(onSpreadChange)
    val reportActivity by rememberUpdatedState(onReaderActivity)
    LaunchedEffect(listState, state.spreadIndex) {
        if (listIndex != state.spreadIndex) {
            listIndex = state.spreadIndex
            listState.scrollToItem(listIndex + 1)
        }
    }
    LaunchedEffect(listState) {
        snapshotFlow {
            if (!listState.isScrollInProgress) return@snapshotFlow null
            if (!listState.canScrollForward) return@snapshotFlow state.spreads.lastIndex
            // Use the same reading line as the web reader, ignoring the tail of the previous page.
            val layout = listState.layoutInfo
            val anchor = layout.viewportStartOffset + layout.viewportSize.height * 0.35f
            val item = layout.visibleItemsInfo.lastOrNull { it.offset <= anchor }
            ((item?.index ?: listState.firstVisibleItemIndex) - 1).coerceIn(0, state.spreads.lastIndex)
        }.collect { index ->
            if (index != null) {
                reportActivity()
                if (index != listIndex) {
                    listIndex = index
                    reportSpread(index)
                }
            }
        }
    }

    val dark = state.backgroundColor == MangaBackgroundColor.Black
    val volumeColors = ButtonDefaults.textButtonColors(
        contentColor = if (dark) KoyomiColors.Surface else KoyomiColors.FgPrimary,
        disabledContentColor = if (dark) KoyomiColors.BorderStrong else KoyomiColors.FgSecondary,
    )
    LazyColumn(
        modifier = modifier,
        state = listState,
        contentPadding = PaddingValues(
            start = if (tablet) 24.dp else 0.dp,
            top = if (tablet) 40.dp else 80.dp,
            end = if (tablet) 24.dp else 0.dp,
            bottom = 64.dp,
        ),
    ) {
        item(key = "previous-volume") {
            TextButton(
                colors = volumeColors,
                onClick = onPrevious,
                enabled = state.previousVolumeId != null || hasPreviousBook,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Icon(
                    ReaderIcons.ChevronUp,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(Modifier.width(8.dp))
                Text(stringResource(if (hasPreviousBook) R.string.reader_previous_book else R.string.reader_previous_volume))
            }
        }
        items(
            count = state.spreads.size,
            key = { index -> state.spreads[index].pages.first().index },
        ) { index ->
            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val spread = state.spreads[index]
                val page = spread.pages.first()
                MangaSpreadArtwork(
                    spread = spread,
                    pageImages = pageImages,
                    pageProgress = pageProgress,
                    loadingPageIndexes = loadingPageIndexes,
                    pageErrors = pageErrors,
                    onRetryPage = onRetryPage,
                    modifier = Modifier
                        .align(Alignment.Center)
                        .pointerInput(page.index) {
                            detectTapGestures(
                                onTap = {
                                    onReaderActivity()
                                    onToggleReaderUi()
                                },
                                onLongPress = { onImageLongPress(page.index) },
                            )
                        }
                        .requiredWidth(maxWidth * (state.pageScale / 100f))
                        .aspectRatio(page.aspectRatio),
                )
            }
        }
        item(key = "next-volume") {
            TextButton(
                colors = volumeColors,
                onClick = onNext,
                enabled = state.nextVolumeId != null || hasNextBook,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(stringResource(if (hasNextBook) R.string.reader_next_book else R.string.reader_next_volume))
                Spacer(Modifier.width(8.dp))
                Icon(
                    ReaderIcons.ChevronDown,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}
