package app.koyomi.feature.reader.manga

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiDurations
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.feature.reader.R
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaSpread

@Composable
internal fun MangaPageTurnContent(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onRetryPage: (Int) -> Unit,
    onImageLongPress: (Int) -> Unit,
    doubleTapFullscreenEnabled: Boolean,
    onToggleFullscreen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AnimatedContent(
        targetState = state.spreadIndex,
        modifier = modifier,
        transitionSpec = {
            fadeIn(tween(KoyomiDurations.Fast.toInt())) togetherWith
                fadeOut(tween(KoyomiDurations.Fast.toInt()))
        },
        label = "Manga spread transition",
    ) { spreadIndex ->
        MangaZoomableSpread(
            spread = state.spreads[spreadIndex],
            direction = state.readingDirection,
            pageImages = pageImages,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            onPrevious = onPrevious,
            onNext = onNext,
            onRetryPage = onRetryPage,
            onImageLongPress = onImageLongPress,
            doubleTapFullscreenEnabled = doubleTapFullscreenEnabled,
            onToggleFullscreen = onToggleFullscreen,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    val pageScale = state.pageScale / 100f
                    scaleX = pageScale
                    scaleY = pageScale
                }
                .padding(horizontal = 14.dp, vertical = 72.dp),
        )
    }
}

@Composable
private fun MangaZoomableSpread(
    spread: MangaSpread,
    direction: MangaReadingDirection,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onRetryPage: (Int) -> Unit,
    onImageLongPress: (Int) -> Unit,
    doubleTapFullscreenEnabled: Boolean,
    onToggleFullscreen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var scale by remember(spread) { mutableFloatStateOf(1f) }
    var translation by remember(spread) { mutableStateOf(Offset.Zero) }
    var horizontalDrag by remember { mutableFloatStateOf(0f) }
    val transformState = rememberTransformableState { zoomChange, panChange, _ ->
        scale = (scale * zoomChange).coerceIn(1f, 4f)
        translation = if (scale > 1f) translation + panChange else Offset.Zero
    }

    Box(
        modifier = modifier
            .pointerInput(direction, scale) {
                detectTapGestures(
                    onDoubleTap = { position ->
                        val isCenter = position.x >= size.width / 3f &&
                            position.x <= size.width * 2f / 3f
                        if (doubleTapFullscreenEnabled && isCenter) {
                            onToggleFullscreen()
                        }
                    },
                    onTap = { position ->
                        if (scale > 1.01f) return@detectTapGestures
                        val tapIsLeft = position.x < size.width / 3f
                        val tapIsRight = position.x > size.width * 2f / 3f
                        when {
                            tapIsLeft && direction == MangaReadingDirection.RightToLeft -> onNext()
                            tapIsLeft -> onPrevious()
                            tapIsRight && direction == MangaReadingDirection.RightToLeft -> onPrevious()
                            tapIsRight -> onNext()
                        }
                    },
                    onLongPress = {
                        if (scale <= 1.01f) {
                            onImageLongPress(spread.pages.first().index)
                        }
                    },
                )
            }
            .transformable(transformState)
            .then(
                if (scale <= 1.01f) {
                    Modifier.pointerInput(direction) {
                        detectHorizontalDragGestures(
                            onDragStart = { horizontalDrag = 0f },
                            onHorizontalDrag = { _, dragAmount ->
                                horizontalDrag += dragAmount
                            },
                            onDragEnd = {
                                if (kotlin.math.abs(horizontalDrag) > 72.dp.toPx()) {
                                    val movedRight = horizontalDrag > 0f
                                    val isNext = if (direction == MangaReadingDirection.RightToLeft) {
                                        movedRight
                                    } else {
                                        !movedRight
                                    }
                                    if (isNext) onNext() else onPrevious()
                                }
                                horizontalDrag = 0f
                            },
                        )
                    }
                } else {
                    Modifier
                },
            ),
        contentAlignment = Alignment.Center,
    ) {
        MangaSpreadArtwork(
            spread = spread,
            pageImages = pageImages,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            onRetryPage = onRetryPage,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                    translationX = translation.x
                    translationY = translation.y
                },
        )
        MangaZoomControls(
            scale = scale,
            onScaleChange = {
                scale = it
                if (scale == 1f) translation = Offset.Zero
            },
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 52.dp),
        )
    }
}

@Composable
private fun MangaZoomControls(
    scale: Float,
    onScaleChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
) {
    val zoomOutDescription = stringResource(R.string.reader_zoom_out)
    val zoomInDescription = stringResource(R.string.reader_zoom_in)
    Surface(
        modifier = modifier,
        color = KoyomiColors.FgPrimary.copy(alpha = 0.82f),
        shape = RoundedCornerShape(KoyomiRadii.Pill),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(
                onClick = { onScaleChange((scale - 0.5f).coerceAtLeast(1f)) },
                enabled = scale > 1f,
                modifier = Modifier
                    .size(36.dp)
                    .semantics {
                        contentDescription = zoomOutDescription
                    },
            ) {
                Text(
                    text = "−",
                    color = KoyomiColors.Surface,
                    style = MaterialTheme.typography.titleMedium,
                )
            }
            Text(
                text = "${(scale * 100).toInt()}%",
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                color = KoyomiColors.Surface,
                style = MaterialTheme.typography.labelSmall,
            )
            IconButton(
                onClick = { onScaleChange((scale + 0.5f).coerceAtMost(4f)) },
                modifier = Modifier
                    .size(36.dp)
                    .semantics {
                        contentDescription = zoomInDescription
                    },
            ) {
                Text(
                    text = "+",
                    color = KoyomiColors.Surface,
                    style = MaterialTheme.typography.titleMedium,
                )
            }
        }
    }
}
