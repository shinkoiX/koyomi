package app.koyomi.feature.reader.manga

import kotlin.math.roundToInt

internal fun resolveMangaTrackTranslationX(dragOffsetPx: Float): Float {
    if (!dragOffsetPx.isFinite()) return 0f
    return dragOffsetPx.roundToInt().toFloat()
}

internal fun resolveMangaVisualBaseIndex(
    spreadIndex: Int,
    spreadCount: Int,
    transitionActive: Boolean,
    transitionBaseIndex: Int,
    gestureActive: Boolean,
    gestureBaseIndex: Int,
    visualBaseIndexOverride: Int?,
): Int {
    if (spreadCount <= 0) return 0
    val fallbackIndex = spreadIndex.coerceIn(0, spreadCount - 1)
    val candidate = when {
        transitionActive -> transitionBaseIndex
        gestureActive -> gestureBaseIndex
        else -> visualBaseIndexOverride ?: fallbackIndex
    }
    return candidate.takeIf { it in 0 until spreadCount } ?: fallbackIndex
}

internal fun shouldClearVisualBaseIndexOverride(
    visualBaseIndexOverride: Int?,
    spreadIndex: Int,
    spreadCount: Int,
    gestureActive: Boolean,
    transitionActive: Boolean,
): Boolean {
    if (visualBaseIndexOverride == null || gestureActive || transitionActive) return false
    return visualBaseIndexOverride == spreadIndex || visualBaseIndexOverride !in 0 until spreadCount
}
