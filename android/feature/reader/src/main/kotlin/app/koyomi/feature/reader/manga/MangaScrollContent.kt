package app.koyomi.feature.reader.manga

import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp

@Composable
internal fun MangaScrollContent(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onSpreadChange: (Int) -> Unit,
    onRetryPage: (Int) -> Unit,
    onImageLongPress: (Int) -> Unit,
    doubleTapFullscreenEnabled: Boolean,
    onToggleFullscreen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val listState = rememberLazyListState()
    LaunchedEffect(state.spreadIndex) {
        if (listState.firstVisibleItemIndex != state.spreadIndex) {
            listState.animateScrollToItem(state.spreadIndex)
        }
    }
    LaunchedEffect(listState.firstVisibleItemIndex) {
        onSpreadChange(listState.firstVisibleItemIndex)
    }

    LazyColumn(
        modifier = modifier,
        state = listState,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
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
                    loadingPageIndexes = loadingPageIndexes,
                    pageErrors = pageErrors,
                    onRetryPage = onRetryPage,
                    modifier = Modifier
                        .align(Alignment.Center)
                        .pointerInput(page.index) {
                            detectTapGestures(
                                onDoubleTap = { position ->
                                    val isCenter = position.x >= size.width / 3f &&
                                        position.x <= size.width * 2f / 3f
                                    if (doubleTapFullscreenEnabled && isCenter) {
                                        onToggleFullscreen()
                                    }
                                },
                                onLongPress = { onImageLongPress(page.index) },
                            )
                        }
                        .requiredWidth(maxWidth * (state.pageScale / 100f))
                        .aspectRatio(page.aspectRatio),
                )
            }
        }
    }
}
