package app.koyomi.feature.reader

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlinx.coroutines.delay

private val BookmarkEase = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
private val BookmarkShape = RoundedCornerShape(topStart = 999.dp, bottomStart = 999.dp)

@Composable
internal fun ReaderTranslationOverlay(
    state: ReaderTranslationUiState,
    tablet: Boolean,
    chromeVisible: Boolean,
    containerOriginInRoot: Offset,
    onOpenTask: (String) -> Unit,
    onCompleteFlight: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    if (state.tasks.isEmpty() && state.flights.isEmpty()) return

    val density = LocalDensity.current
    val statusBarTopPx = WindowInsets.statusBars.getTop(density).toFloat()
    val navBarBottomPx = WindowInsets.navigationBars.getBottom(density).toFloat()

    BoxWithConstraints(modifier = modifier.fillMaxSize()) {
        val containerWidthPx = with(density) { maxWidth.toPx() }
        val containerHeightPx = with(density) { maxHeight.toPx() }
        val bottomMarginPx = navBarBottomPx + with(density) { 20.dp.toPx() }
        val minTopPx = statusBarTopPx + with(density) {
            if (!tablet && chromeVisible) 76.dp.toPx() else 12.dp.toPx()
        }
        val defaultTopPx = statusBarTopPx + with(density) {
            when {
                tablet -> 24.dp.toPx()
                chromeVisible -> 76.dp.toPx()
                else -> 16.dp.toPx()
            }
        }
        var customRailTopPx by remember { mutableStateOf<Float?>(null) }
        var railHeightPx by remember { mutableFloatStateOf(0f) }
        var isDragging by remember { mutableStateOf(false) }

        LaunchedEffect(containerHeightPx, railHeightPx, minTopPx, bottomMarginPx, state.tasks.size) {
            val current = customRailTopPx ?: return@LaunchedEffect
            customRailTopPx = clampReaderTranslationRailTopPx(
                desiredTopPx = current,
                railHeightPx = railHeightPx,
                containerHeightPx = containerHeightPx,
                minTopPx = minTopPx,
                bottomMarginPx = bottomMarginPx,
            )
        }

        val targetTopPx = customRailTopPx ?: defaultTopPx
        val animatedTopPx by animateFloatAsState(
            targetValue = targetTopPx,
            animationSpec = tween(durationMillis = if (isDragging) 0 else 200),
            label = "translationRailTop",
        )
        val effectiveTopPx = if (isDragging) targetTopPx else animatedTopPx

        val currentEffectiveTop by rememberUpdatedState(effectiveTopPx)
        val currentRailHeight by rememberUpdatedState(railHeightPx)
        val currentMinTop by rememberUpdatedState(minTopPx)
        val currentContainerHeight by rememberUpdatedState(containerHeightPx)
        val currentBottomMargin by rememberUpdatedState(bottomMarginPx)

        val activeFlightTaskIds = remember(state.flights) {
            state.flights.map(ReaderTranslationFlight::taskId).toSet()
        }

        if (!state.isDialogOpen && state.tasks.isNotEmpty()) {
            val edgeOverlapPx = with(density) { 1.dp.roundToPx() }
            Column(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .offset { IntOffset(x = edgeOverlapPx, y = effectiveTopPx.roundToInt()) }
                    .onSizeChanged { railHeightPx = it.height.toFloat() },
                horizontalAlignment = Alignment.End,
                verticalArrangement = Arrangement.spacedBy(if (tablet) 8.dp else 6.dp),
            ) {
                state.tasks.forEach { task ->
                    key(task.id) {
                        TranslationBookmarkTab(
                            task = task,
                            tablet = tablet,
                            delayEntry = task.id in activeFlightTaskIds,
                            onTap = { onOpenTask(task.id) },
                            onDragStart = {
                                isDragging = true
                                currentEffectiveTop
                            },
                            onDragMove = { startTopPx, totalDeltaY ->
                                customRailTopPx = clampReaderTranslationRailTopPx(
                                    desiredTopPx = startTopPx + totalDeltaY,
                                    railHeightPx = currentRailHeight,
                                    containerHeightPx = currentContainerHeight,
                                    minTopPx = currentMinTop,
                                    bottomMarginPx = currentBottomMargin,
                                )
                            },
                            onDragEnd = { isDragging = false },
                        )
                    }
                }
            }
        }

        state.flights.forEach { flight ->
            key(flight.id) {
                val slotIndex = state.tasks
                    .indexOfFirst { it.id == flight.taskId }
                    .coerceAtLeast(0)
                val rowPitchPx = with(density) { if (tablet) 44.dp.toPx() else 38.dp.toPx() }
                val rowHalfHeightPx = with(density) { if (tablet) 18.dp.toPx() else 16.dp.toPx() }
                val destination = Offset(
                    x = containerWidthPx - with(density) { if (tablet) 28.dp.toPx() else 16.dp.toPx() },
                    y = effectiveTopPx + slotIndex * rowPitchPx + rowHalfHeightPx,
                )
                val origin = flight.origin?.let { point ->
                    Offset(
                        x = (point.xPx - containerOriginInRoot.x).coerceIn(24f, containerWidthPx - 24f),
                        y = (point.yPx - containerOriginInRoot.y).coerceIn(24f, containerHeightPx - 24f),
                    )
                } ?: Offset(
                    x = containerWidthPx * 0.5f,
                    y = containerHeightPx * 0.78f,
                )
                TranslationFlightBadge(
                    flightId = flight.id,
                    origin = origin,
                    destination = destination,
                    minArcTopPx = statusBarTopPx + with(density) { 24.dp.toPx() },
                    onComplete = { onCompleteFlight(flight.id) },
                )
            }
        }
    }
}

@Composable
private fun TranslationBookmarkTab(
    task: ReaderTranslationTask,
    tablet: Boolean,
    delayEntry: Boolean,
    onTap: () -> Unit,
    onDragStart: () -> Float,
    onDragMove: (startTopPx: Float, totalDeltaY: Float) -> Unit,
    onDragEnd: () -> Unit,
) {
    val currentOnTap by rememberUpdatedState(onTap)
    val currentOnDragStart by rememberUpdatedState(onDragStart)
    val currentOnDragMove by rememberUpdatedState(onDragMove)
    val currentOnDragEnd by rememberUpdatedState(onDragEnd)
    var visible by remember { mutableStateOf(!delayEntry) }

    LaunchedEffect(delayEntry) {
        if (!visible) {
            delay(220L)
            visible = true
        }
    }

    val statusDescription = when (task.status) {
        ReaderTranslationTaskStatus.Streaming ->
            if (task.thinkingText.isNotEmpty() && task.text.isEmpty()) {
                stringResource(R.string.reader_thinking_in_progress)
            } else {
                stringResource(R.string.reader_translating)
            }
        ReaderTranslationTaskStatus.Ready -> stringResource(R.string.reader_translation_ready)
        ReaderTranslationTaskStatus.Error -> stringResource(R.string.reader_translation_failed)
    }
    val accessibilityLabel = "${task.label} · $statusDescription"
    val borderColor = when (task.status) {
        ReaderTranslationTaskStatus.Ready -> KoyomiColors.SuccessBorder
        ReaderTranslationTaskStatus.Error -> KoyomiColors.DangerBorder
        ReaderTranslationTaskStatus.Streaming -> KoyomiColors.BorderStrong
    }

    AnimatedVisibility(
        visible = visible,
        enter = fadeIn(tween(180)) + slideInHorizontally(
            initialOffsetX = { it },
            animationSpec = tween(220, easing = BookmarkEase),
        ),
        exit = fadeOut(tween(140)) + slideOutHorizontally(
            targetOffsetX = { it },
            animationSpec = tween(180, easing = BookmarkEase),
        ),
    ) {
        Surface(
            modifier = Modifier
                .semantics {
                    contentDescription = accessibilityLabel
                    role = Role.Button
                }
                .pointerInput(task.id) {
                    awaitEachGesture {
                        val down = awaitFirstDown(requireUnconsumed = false)
                        down.consume()
                        val touchSlop = viewConfiguration.touchSlop
                        var totalDeltaX = 0f
                        var totalDeltaY = 0f
                        var dragged = false
                        var startTopPx = 0f
                        var cancelled = false

                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id }
                                ?: event.changes.firstOrNull()
                                ?: break
                            if (!change.pressed) {
                                if (dragged) {
                                    change.consume()
                                }
                                break
                            }
                            val delta = change.positionChange()
                            totalDeltaX += delta.x
                            totalDeltaY += delta.y
                            if (!dragged && abs(totalDeltaY) > touchSlop) {
                                dragged = true
                                startTopPx = currentOnDragStart()
                            }
                            if (dragged) {
                                change.consume()
                                currentOnDragMove(startTopPx, totalDeltaY)
                            } else if (change.isConsumed || abs(totalDeltaX) > touchSlop * 2f) {
                                cancelled = true
                                break
                            }
                        }

                        if (dragged) {
                            currentOnDragEnd()
                        } else if (!cancelled) {
                            currentOnTap()
                        }
                    }
                }
                .then(
                    if (tablet) {
                        Modifier.height(36.dp)
                    } else {
                        Modifier.size(width = 33.dp, height = 32.dp)
                    },
                ),
            shape = BookmarkShape,
            color = KoyomiColors.Surface.copy(alpha = 0.95f),
            border = BorderStroke(1.dp, borderColor),
            shadowElevation = 2.dp,
        ) {
            if (tablet) {
                Row(
                    modifier = Modifier.padding(start = 10.dp, end = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    TranslationStatusGlyph(status = task.status)
                    Text(
                        text = task.label,
                        modifier = Modifier.widthIn(max = 88.dp),
                        color = KoyomiColors.FgPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                        ),
                    )
                }
            } else {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center,
                ) {
                    TranslationStatusGlyph(status = task.status)
                }
            }
        }
    }
}

@Composable
private fun TranslationStatusGlyph(
    status: ReaderTranslationTaskStatus,
) {
    when (status) {
        ReaderTranslationTaskStatus.Streaming -> {
            val pulseTransition = rememberInfiniteTransition(label = "streamingDot")
            val dotAlpha by pulseTransition.animateFloat(
                initialValue = 1f,
                targetValue = 0.35f,
                animationSpec = infiniteRepeatable(
                    animation = tween(durationMillis = 850, easing = LinearEasing),
                    repeatMode = RepeatMode.Reverse,
                ),
                label = "streamingDotAlpha",
            )
            Box(
                modifier = Modifier
                    .size(16.dp)
                    .background(KoyomiColors.AccentSoft, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .size(8.dp)
                        .alpha(dotAlpha)
                        .background(KoyomiColors.Accent, CircleShape),
                )
            }
        }
        ReaderTranslationTaskStatus.Ready -> {
            Box(
                modifier = Modifier
                    .size(16.dp)
                    .background(KoyomiColors.SuccessSoft, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = ReaderIcons.Check,
                    contentDescription = null,
                    tint = KoyomiColors.Success,
                    modifier = Modifier.size(11.dp),
                )
            }
        }
        ReaderTranslationTaskStatus.Error -> {
            Icon(
                imageVector = ReaderIcons.AlertCircle,
                contentDescription = null,
                tint = KoyomiColors.Danger,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

@Composable
private fun TranslationFlightBadge(
    flightId: String,
    origin: Offset,
    destination: Offset,
    minArcTopPx: Float,
    onComplete: () -> Unit,
) {
    val progress = remember(flightId) { Animatable(0f) }
    val density = LocalDensity.current
    val badgeRadiusPx = with(density) { 18.dp.toPx() }
    val arcLiftPx = with(density) { 44.dp.toPx() }
    val controlPoint = Offset(
        x = origin.x + (destination.x - origin.x) * 0.56f,
        y = max(minArcTopPx, min(origin.y, destination.y) - arcLiftPx),
    )

    LaunchedEffect(flightId) {
        progress.animateTo(
            targetValue = 1f,
            animationSpec = tween(durationMillis = 440, easing = BookmarkEase),
        )
        onComplete()
    }

    val t = progress.value
    val oneMinusT = 1f - t
    val currentX = oneMinusT * oneMinusT * origin.x +
        2f * oneMinusT * t * controlPoint.x +
        t * t * destination.x
    val currentY = oneMinusT * oneMinusT * origin.y +
        2f * oneMinusT * t * controlPoint.y +
        t * t * destination.y
    val scale = if (t < 0.55f) {
        1.05f - (t / 0.55f) * 0.13f
    } else {
        0.92f - ((t - 0.55f) / 0.45f) * 0.30f
    }
    val alpha = if (t < 0.72f) 1f else ((1f - t) / 0.28f).coerceIn(0f, 1f)

    Surface(
        modifier = Modifier
            .offset {
                IntOffset(
                    x = (currentX - badgeRadiusPx).roundToInt(),
                    y = (currentY - badgeRadiusPx).roundToInt(),
                )
            }
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
                this.alpha = alpha
            }
            .size(36.dp),
        shape = CircleShape,
        color = KoyomiColors.Surface,
        border = BorderStroke(1.dp, KoyomiColors.BorderStrong),
        shadowElevation = 3.dp,
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = ReaderIcons.Languages,
                contentDescription = null,
                tint = KoyomiColors.Accent,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}
