package app.koyomi.feature.reader.manga

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.RotateLeft
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderPageSlideDurationMs
import app.koyomi.feature.reader.ReaderTapZone
import app.koyomi.feature.reader.ReaderZoomState
import app.koyomi.feature.reader.readerDragDirection
import app.koyomi.feature.reader.readerTapZone
import app.koyomi.feature.reader.shouldCommitReaderPageDrag
import app.koyomi.feature.reader.shouldStartReaderPageDrag
import app.koyomi.feature.reader.updateReaderZoom
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaPageLoadProgress
import app.koyomi.shared.reader.MangaSpread
import kotlinx.coroutines.launch

private val ReaderPageEasing = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)

@Composable
internal fun MangaPageTurnContent(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    pageProgress: Map<Int, MangaPageLoadProgress>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onRetryPage: (Int) -> Unit,
    onImageLongPress: (Int) -> Unit,
    doubleTapFullscreenEnabled: Boolean,
    onToggleFullscreen: () -> Unit,
    onToggleReaderUi: () -> Unit,
    onReaderActivity: () -> Unit,
    readerUiVisible: Boolean,
    modifier: Modifier = Modifier,
) {
    val nextWhenDraggingRight =
        state.readingDirection == MangaReadingDirection.RightToLeft
    val flowSign = if (nextWhenDraggingRight) 1 else -1
    val dragOffset = remember { Animatable(0f) }
    val scope = rememberCoroutineScope()
    var viewportSize by remember { mutableStateOf(IntSize.Zero) }
    var totalDrag by remember { mutableStateOf(Offset.Zero) }
    var dragDirection by remember { mutableIntStateOf(0) }
    var transitionActive by remember { mutableStateOf(false) }
    var zoomState by remember { mutableStateOf(ReaderZoomState()) }
    var zoomViewport by remember { mutableStateOf(IntSize.Zero) }

    LaunchedEffect(
        state.spreadIndex,
        state.pageScale,
        state.pageLayout,
        state.readingDirection,
    ) {
        zoomState = ReaderZoomState()
    }

    fun settleDrag(commit: Boolean) {
        if (dragDirection == 0 || transitionActive) return
        val direction = dragDirection
        transitionActive = true
        scope.launch {
            dragOffset.animateTo(
                targetValue = if (commit) {
                    direction * flowSign * viewportSize.width.toFloat()
                } else {
                    0f
                },
                animationSpec = tween(
                    durationMillis = ReaderPageSlideDurationMs,
                    easing = ReaderPageEasing,
                ),
            )
            if (commit) {
                zoomState = ReaderZoomState()
                if (direction > 0) onNext() else onPrevious()
            }
            dragOffset.snapTo(0f)
            totalDrag = Offset.Zero
            dragDirection = 0
            transitionActive = false
        }
    }

    fun requestPageTurn(direction: Int) {
        if (transitionActive) return
        if (state.spreads.getOrNull(state.spreadIndex + direction) == null) {
            if (direction > 0) onNext() else onPrevious()
            return
        }
        dragDirection = direction
        settleDrag(true)
    }

    BoxWithConstraints(
        modifier = modifier
            .onSizeChanged { viewportSize = it }
            .pointerInput(
                state.spreadIndex,
                state.readingDirection,
                zoomState.scale,
                transitionActive,
            ) {
                detectTapGestures(
                    onDoubleTap = { position ->
                        if (
                            doubleTapFullscreenEnabled &&
                            readerTapZone(position.x, size.width.toFloat()) ==
                            ReaderTapZone.Center
                        ) {
                            onToggleFullscreen()
                        }
                    },
                    onTap = { position ->
                        onReaderActivity()
                        if (zoomState.scale > 1f || transitionActive) {
                            if (zoomState.scale > 1f) onToggleReaderUi()
                            return@detectTapGestures
                        }
                        when (readerTapZone(position.x, size.width.toFloat())) {
                            ReaderTapZone.Center -> onToggleReaderUi()
                            ReaderTapZone.PreviousSide -> {
                                if (state.readingDirection ==
                                    MangaReadingDirection.RightToLeft
                                ) {
                                    requestPageTurn(1)
                                } else {
                                    requestPageTurn(-1)
                                }
                            }
                            ReaderTapZone.NextSide -> {
                                if (state.readingDirection ==
                                    MangaReadingDirection.RightToLeft
                                ) {
                                    requestPageTurn(-1)
                                } else {
                                    requestPageTurn(1)
                                }
                            }
                        }
                    },
                    onLongPress = {
                        if (zoomState.scale <= 1f && !transitionActive) {
                            onImageLongPress(
                                state.spreads[state.spreadIndex].pages.first().index,
                            )
                        }
                    },
                )
            }
            .pointerInput(
                state.spreadIndex,
                state.readingDirection,
                zoomState.scale,
                transitionActive,
            ) {
                detectDragGestures(
                    onDragStart = {
                        totalDrag = Offset.Zero
                        dragDirection = 0
                        onReaderActivity()
                    },
                    onDrag = { change, amount ->
                        if (zoomState.scale > 1f || transitionActive) return@detectDragGestures
                        totalDrag += amount
                        if (
                            dragDirection == 0 &&
                            shouldStartReaderPageDrag(totalDrag.x, totalDrag.y)
                        ) {
                            dragDirection = readerDragDirection(
                                deltaX = totalDrag.x,
                                nextWhenDraggingRight = nextWhenDraggingRight,
                            )
                        }
                        if (dragDirection != 0) {
                            change.consume()
                            onReaderActivity()
                            scope.launch {
                                dragOffset.snapTo(
                                    totalDrag.x.coerceIn(
                                        -viewportSize.width.toFloat(),
                                        viewportSize.width.toFloat(),
                                    ),
                                )
                            }
                        }
                    },
                    onDragCancel = { settleDrag(false) },
                    onDragEnd = {
                        settleDrag(
                            shouldCommitReaderPageDrag(
                                deltaX = totalDrag.x,
                                deltaY = totalDrag.y,
                                viewportWidth = viewportSize.width.toFloat(),
                            ),
                        )
                    },
                )
            }
            .pointerInput(state.spreadIndex, state.pageScale) {
                detectReaderPinchGestures { centroid, pan, zoom ->
                    onReaderActivity()
                    zoomState = updateReaderZoom(
                        state = zoomState,
                        viewportWidth = zoomViewport.width.toFloat(),
                        viewportHeight = zoomViewport.height.toFloat(),
                        centroidX = centroid.x,
                        centroidY = centroid.y,
                        zoomChange = zoom,
                        panX = pan.x,
                        panY = pan.y,
                    )
                }
            },
    ) {
        val tablet = maxWidth >= 768.dp
        val currentSpread = state.spreads[state.spreadIndex]
        val targetIndex = state.spreadIndex + dragDirection
        val targetSpread = state.spreads.getOrNull(targetIndex)
        val targetSurfaceOffset = when {
            dragDirection == 0 -> 0f
            flowSign * dragDirection == 1 -> -viewportSize.width.toFloat()
            else -> viewportSize.width.toFloat()
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer { translationX = dragOffset.value },
        ) {
            MangaPageSurface(
                spread = currentSpread,
                pageImages = pageImages,
                pageProgress = pageProgress,
                loadingPageIndexes = loadingPageIndexes,
                pageErrors = pageErrors,
                onRetryPage = onRetryPage,
                pageScale = state.pageScale,
                tablet = tablet,
                modifier = Modifier
                    .fillMaxSize()
                    .onSizeChanged { zoomViewport = it }
                    .graphicsLayer {
                        transformOrigin = TransformOrigin(0f, 0f)
                        scaleX = zoomState.scale
                        scaleY = zoomState.scale
                        translationX = zoomState.offsetX
                        translationY = zoomState.offsetY
                    },
            )
            targetSpread?.let {
                MangaPageSurface(
                    spread = it,
                    pageImages = pageImages,
                    pageProgress = pageProgress,
                    loadingPageIndexes = loadingPageIndexes,
                    pageErrors = pageErrors,
                    onRetryPage = onRetryPage,
                    pageScale = state.pageScale,
                    tablet = tablet,
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer { translationX = targetSurfaceOffset },
                )
            }
        }
        ReaderZoomControl(
            visible = zoomState.scale > 1f,
            scale = zoomState.scale,
            raised = readerUiVisible,
            onReset = {
                onReaderActivity()
                zoomState = ReaderZoomState()
            },
            modifier = Modifier.align(Alignment.BottomCenter),
        )
    }
}

@Composable
private fun MangaPageSurface(
    spread: MangaSpread,
    pageImages: Map<Int, ByteArray>,
    pageProgress: Map<Int, MangaPageLoadProgress>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onRetryPage: (Int) -> Unit,
    pageScale: Int,
    tablet: Boolean,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier.padding(horizontal = if (tablet) 24.dp else 0.dp),
        contentAlignment = Alignment.Center,
    ) {
        MangaSpreadArtwork(
            spread = spread,
            pageImages = pageImages,
            pageProgress = pageProgress,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            onRetryPage = onRetryPage,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    val scale = pageScale / 100f
                    scaleX = scale
                    scaleY = scale
                },
        )
    }
}

@Composable
private fun ReaderZoomControl(
    visible: Boolean,
    scale: Float,
    raised: Boolean,
    onReset: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AnimatedVisibility(
        visible = visible,
        modifier = modifier
            .navigationBarsPadding()
            .padding(bottom = if (raised) 96.dp else 24.dp),
        enter = fadeIn(),
        exit = fadeOut(),
    ) {
        Surface(
            color = KoyomiColors.Surface.copy(alpha = 0.95f),
            shape = RoundedCornerShape(KoyomiRadii.Pill),
            shadowElevation = 8.dp,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 14.dp),
            ) {
                Text(
                    text = "${(scale * 100).toInt()}%",
                    color = KoyomiColors.FgSecondary,
                )
                IconButton(onClick = onReset) {
                    Icon(
                        Icons.AutoMirrored.Outlined.RotateLeft,
                        contentDescription = stringResource(R.string.reader_reset_zoom),
                        tint = KoyomiColors.FgSecondary,
                    )
                }
            }
        }
    }
}
