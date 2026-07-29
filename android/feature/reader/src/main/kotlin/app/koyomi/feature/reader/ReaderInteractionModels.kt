package app.koyomi.feature.reader

import kotlin.math.abs

internal const val ReaderChromeAutoHideDurationMs = 2_000L
internal const val ReaderChromeMotionDurationMs = 200
internal const val ReaderRailMotionDurationMs = 300
internal const val ReaderPageSlideDurationMs = 360
internal const val ReaderSelectionMenuMotionDurationMs = 100

internal enum class ReaderTapZone {
    PreviousSide,
    Center,
    NextSide,
}

internal fun readerTapZone(
    x: Float,
    width: Float,
): ReaderTapZone {
    val normalized = x / width.coerceAtLeast(1f)
    return when {
        normalized < 0.35f -> ReaderTapZone.PreviousSide
        normalized > 0.65f -> ReaderTapZone.NextSide
        else -> ReaderTapZone.Center
    }
}

internal fun readerDragDirection(
    deltaX: Float,
    nextWhenDraggingRight: Boolean,
): Int = if ((deltaX > 0f) == nextWhenDraggingRight) 1 else -1

internal fun shouldStartReaderPageDrag(
    deltaX: Float,
    deltaY: Float,
): Boolean = abs(deltaX) >= 8f && abs(deltaX) >= abs(deltaY) * 1.2f

internal fun shouldCommitReaderPageDrag(
    deltaX: Float,
    deltaY: Float,
    viewportWidth: Float,
): Boolean {
    val dragThreshold = (viewportWidth * 0.14f).coerceIn(36f, 80f)
    val passedDragThreshold = abs(deltaX) >= dragThreshold
    val passedSwipeThreshold = abs(deltaX) >= 50f &&
        abs(deltaX) >= abs(deltaY) * 1.25f
    return passedDragThreshold || passedSwipeThreshold
}

internal fun shouldConsumeReaderTransform(
    pointerCount: Int,
    transformActive: Boolean,
): Boolean = transformActive || pointerCount >= 2

internal data class ReaderZoomState(
    val scale: Float = 1f,
    val offsetX: Float = 0f,
    val offsetY: Float = 0f,
)

internal fun updateReaderZoom(
    state: ReaderZoomState,
    viewportWidth: Float,
    viewportHeight: Float,
    centroidX: Float,
    centroidY: Float,
    zoomChange: Float,
    panX: Float,
    panY: Float,
): ReaderZoomState {
    val nextScale = (state.scale * zoomChange).coerceIn(1f, 4f)
    if (nextScale <= 1.02f && nextScale < state.scale) return ReaderZoomState()
    if (nextScale == 1f) return ReaderZoomState()

    val scaleRatio = nextScale / state.scale
    return clampReaderZoom(
        ReaderZoomState(
            scale = nextScale,
            offsetX = centroidX -
                (centroidX - state.offsetX) * scaleRatio +
                panX,
            offsetY = centroidY -
                (centroidY - state.offsetY) * scaleRatio +
                panY,
        ),
        viewportWidth = viewportWidth,
        viewportHeight = viewportHeight,
    )
}

internal fun panReaderZoom(
    state: ReaderZoomState,
    viewportWidth: Float,
    viewportHeight: Float,
    deltaX: Float,
    deltaY: Float,
): ReaderZoomState = clampReaderZoom(
    state.copy(
        offsetX = state.offsetX + deltaX,
        offsetY = state.offsetY + deltaY,
    ),
    viewportWidth = viewportWidth,
    viewportHeight = viewportHeight,
)

private fun clampReaderZoom(
    state: ReaderZoomState,
    viewportWidth: Float,
    viewportHeight: Float,
): ReaderZoomState {
    if (state.scale <= 1f) return ReaderZoomState()
    return state.copy(
        offsetX = state.offsetX.coerceIn(
            viewportWidth - viewportWidth * state.scale,
            0f,
        ),
        offsetY = state.offsetY.coerceIn(
            viewportHeight - viewportHeight * state.scale,
            0f,
        ),
    )
}
