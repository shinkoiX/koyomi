package app.koyomi.feature.reader.manga

import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderIcons
import app.koyomi.shared.reader.MangaPageLoadProgress
import kotlinx.coroutines.flow.drop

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
    onToggleReaderUi: () -> Unit,
    onReaderActivity: () -> Unit,
    viewportHeight: Dp,
    tablet: Boolean,
    modifier: Modifier = Modifier,
) {
    val listState = rememberLazyListState()
    LaunchedEffect(state.spreadIndex) {
        val listIndex = state.spreadIndex + 1
        if (listState.firstVisibleItemIndex != listIndex) {
            listState.animateScrollToItem(listIndex)
        }
    }
    LaunchedEffect(listState.firstVisibleItemIndex) {
        onSpreadChange(
            (listState.firstVisibleItemIndex - 1)
                .coerceIn(0, state.spreads.lastIndex),
        )
    }
    LaunchedEffect(listState) {
        snapshotFlow {
            listState.firstVisibleItemIndex to listState.firstVisibleItemScrollOffset
        }
            .drop(1)
            .collect { onReaderActivity() }
    }

    LazyColumn(
        modifier = modifier,
        state = listState,
        verticalArrangement = Arrangement.spacedBy(8.dp),
        contentPadding = PaddingValues(
            start = if (tablet) 24.dp else 0.dp,
            top = if (tablet) 40.dp else 80.dp,
            end = if (tablet) 24.dp else 0.dp,
            bottom = 64.dp,
        ),
    ) {
        item(key = "previous-volume") {
            TextButton(
                onClick = onPrevious,
                enabled = state.previousVolumeId != null,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Icon(
                    ReaderIcons.ChevronUp,
                    contentDescription = null,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(Modifier.width(8.dp))
                Text(stringResource(R.string.reader_previous_volume))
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
                        .heightIn(min = viewportHeight * 0.6f)
                        .aspectRatio(page.aspectRatio),
                )
            }
        }
        item(key = "next-volume") {
            TextButton(
                onClick = onNext,
                enabled = state.nextVolumeId != null,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(stringResource(R.string.reader_next_volume))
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
