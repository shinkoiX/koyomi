package app.koyomi.feature.reader.manga

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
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
import app.koyomi.feature.reader.ReaderIcons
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
import kotlinx.coroutines.Job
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
    onToggleReaderUi: () -> Unit,
    onReaderActivity: () -> Unit,
    readerUiVisible: Boolean,
    modifier: Modifier = Modifier,
) {
    val latestState by rememberUpdatedState(state)
    val latestOnPrevious by rememberUpdatedState(onPrevious)
    val latestOnNext by rememberUpdatedState(onNext)
    val nextWhenDraggingRight =
        state.readingDirection == MangaReadingDirection.RightToLeft
    val flowSign = if (nextWhenDraggingRight) 1 else -1
    val scope = rememberCoroutineScope()
    var viewportSize by remember { mutableStateOf(IntSize.Zero) }
    var totalDrag by remember { mutableStateOf(Offset.Zero) }
    var dragDirection by remember { mutableIntStateOf(0) }
    var dragOffsetPx by remember { mutableFloatStateOf(0f) }
    var gestureBaseIndex by remember { mutableIntStateOf(0) }
    var gestureActive by remember { mutableStateOf(false) }
    var visualBaseIndexOverride by remember { mutableStateOf<Int?>(null) }
    var transitionBaseIndex by remember { mutableIntStateOf(0) }
    var transitionDirection by remember { mutableIntStateOf(0) }
    var transitionCommits by remember { mutableStateOf(false) }
    var transitionActive by remember { mutableStateOf(false) }
    var transitionJob by remember { mutableStateOf<Job?>(null) }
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

    fun interruptPageTurn(): Int? {
        if (!transitionActive) return null
        transitionJob?.cancel()
        transitionJob = null
        val settledIndex = if (transitionCommits) {
            transitionBaseIndex + transitionDirection
        } else {
            transitionBaseIndex
        }
        if (transitionCommits) {
            visualBaseIndexOverride = settledIndex
            zoomState = ReaderZoomState()
            if (transitionDirection > 0) latestOnNext() else latestOnPrevious()
        }
        dragOffsetPx = 0f
        totalDrag = Offset.Zero
        transitionDirection = 0
        transitionCommits = false
        transitionActive = false
        return settledIndex
    }

    fun settleDrag(commit: Boolean) {
        if (dragDirection == 0 || transitionActive) return
        val direction = dragDirection
        transitionBaseIndex = gestureBaseIndex
        dragDirection = 0
        gestureActive = false
        if (gestureBaseIndex + direction !in latestState.spreads.indices) {
            // Keep the last page mounted while the volume confirmation is visible.
            dragOffsetPx = 0f
            totalDrag = Offset.Zero
            if (commit) {
                if (direction > 0) latestOnNext() else latestOnPrevious()
            }
            return
        }
        transitionDirection = direction
        transitionCommits = commit
        transitionActive = true
        transitionJob = scope.launch {
            animate(
                initialValue = dragOffsetPx,
                targetValue = if (commit) {
                    direction * flowSign * viewportSize.width.toFloat()
                } else {
                    0f
                },
                animationSpec = tween(
                    durationMillis = ReaderPageSlideDurationMs,
                    easing = ReaderPageEasing,
                ),
            ) { value, _ ->
                dragOffsetPx = value
            }
            if (commit) {
                visualBaseIndexOverride = transitionBaseIndex + direction
                zoomState = ReaderZoomState()
                if (direction > 0) latestOnNext() else latestOnPrevious()
            }
            dragOffsetPx = 0f
            totalDrag = Offset.Zero
            transitionDirection = 0
            transitionCommits = false
            transitionActive = false
            transitionJob = null
        }
    }

    fun requestPageTurn(direction: Int) {
        val interruptedIndex = interruptPageTurn()
        val baseIndex = visualBaseIndexOverride
            ?: interruptedIndex
            ?: latestState.spreadIndex
        gestureBaseIndex = baseIndex
        gestureActive = true
        dragDirection = direction
        settleDrag(true)
    }

    LaunchedEffect(
        state.spreadIndex,
        gestureActive,
        transitionActive,
        visualBaseIndexOverride,
    ) {
        if (
            !gestureActive &&
            !transitionActive &&
            visualBaseIndexOverride == state.spreadIndex
        ) {
            visualBaseIndexOverride = null
        }
    }

    BoxWithConstraints(
        modifier = modifier
            .onSizeChanged { viewportSize = it }
            .pointerInput(
                state.bookId,
                state.contentRevision,
                state.selectedVolumeId,
                state.readingDirection,
                zoomState.scale,
            ) {
                detectTapGestures(
                    onPress = {
                        interruptPageTurn()?.let { interruptedIndex ->
                            visualBaseIndexOverride = interruptedIndex
                        }
                    },
                    onTap = { position ->
                        onReaderActivity()
                        if (zoomState.scale > 1f) {
                            onToggleReaderUi()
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
                                latestState.spreads[
                                    latestState.spreadIndex
                                ].pages.first().index,
                            )
                        }
                    },
                )
            }
            .pointerInput(
                state.bookId,
                state.contentRevision,
                state.selectedVolumeId,
                state.readingDirection,
                zoomState.scale,
            ) {
                detectDragGestures(
                    onDragStart = {
                        gestureBaseIndex = visualBaseIndexOverride
                            ?: interruptPageTurn()
                            ?: latestState.spreadIndex
                        gestureActive = true
                        totalDrag = Offset.Zero
                        dragDirection = 0
                        onReaderActivity()
                    },
                    onDrag = { change, amount ->
                        if (zoomState.scale > 1f) return@detectDragGestures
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
                            if (gestureBaseIndex + dragDirection in latestState.spreads.indices) {
                                val width = viewportSize.width.toFloat()
                                dragOffsetPx = totalDrag.x.coerceIn(-width, width)
                            }
                        }
                    },
                    onDragCancel = {
                        if (dragDirection == 0) {
                            gestureActive = false
                            totalDrag = Offset.Zero
                        } else {
                            settleDrag(false)
                        }
                    },
                    onDragEnd = {
                        val shouldCommit = shouldCommitReaderPageDrag(
                            deltaX = totalDrag.x,
                            deltaY = totalDrag.y,
                            viewportWidth = viewportSize.width.toFloat(),
                        )
                        if (dragDirection == 0) {
                            gestureActive = false
                            totalDrag = Offset.Zero
                        } else {
                            settleDrag(shouldCommit)
                        }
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
        val visualBaseIndex = when {
            transitionActive -> transitionBaseIndex
            gestureActive -> gestureBaseIndex
            else -> visualBaseIndexOverride ?: state.spreadIndex
        }
        val warmSpreadIndexes = listOf(
            visualBaseIndex,
            visualBaseIndex - 1,
            visualBaseIndex + 1,
        ).filter(state.spreads.indices::contains)
        Box(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer { translationX = dragOffsetPx },
        ) {
            warmSpreadIndexes.forEach { spreadIndex ->
                val spread = state.spreads[spreadIndex]
                val relativeDirection = spreadIndex.compareTo(visualBaseIndex)
                val surfaceOffset = when {
                    relativeDirection == 0 -> 0f
                    flowSign * relativeDirection == 1 ->
                        -viewportSize.width.toFloat()
                    else -> viewportSize.width.toFloat()
                }
                key(
                    state.contentRevision,
                    state.selectedVolumeId,
                    spread.pages.first().index,
                ) {
                    val surfaceModifier = if (relativeDirection == 0) {
                        Modifier
                            .fillMaxSize()
                            .onSizeChanged { zoomViewport = it }
                            .graphicsLayer {
                                transformOrigin = TransformOrigin(0f, 0f)
                                scaleX = zoomState.scale
                                scaleY = zoomState.scale
                                translationX = zoomState.offsetX
                                translationY = zoomState.offsetY
                            }
                    } else {
                        Modifier
                            .fillMaxSize()
                            .graphicsLayer { translationX = surfaceOffset }
                    }
                    MangaPageSurface(
                        spread = spread,
                        pageImages = pageImages,
                        pageProgress = pageProgress,
                        loadingPageIndexes = loadingPageIndexes,
                        pageErrors = pageErrors,
                        onRetryPage = onRetryPage,
                        pageScale = state.pageScale,
                        tablet = tablet,
                        modifier = surfaceModifier,
                    )
                }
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
                        ReaderIcons.RotateCounterClockwise,
                        contentDescription = stringResource(R.string.reader_reset_zoom),
                        tint = KoyomiColors.FgSecondary,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }
    }
}
