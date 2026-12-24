package app.koyomi.feature.catalog

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import app.koyomi.core.designsystem.KoyomiDurations
import app.koyomi.core.designsystem.KoyomiSizes

// Novel switches change the saved-state key, so keep the outgoing order above the book's state provider.
class BookSeriesTransition {
    internal var previous: BookSeries? = null
}

@Composable
internal fun Modifier.seriesTransition(
    transition: BookSeriesTransition,
    detail: BookSeries,
    bookId: String,
): Modifier {
    val targetId = detail.volumes.getOrNull(detail.currentIndex)?.id ?: bookId
    val direction = remember(transition, targetId) {
        transition.previous?.directionTo(targetId) ?: 0
    }
    SideEffect { transition.previous = detail }
    if (direction == 0) return this

    val progress = remember(targetId) { Animatable(0f) }
    LaunchedEffect(progress) {
        progress.animateTo(1f, tween(KoyomiDurations.Component.toInt(), easing = LinearOutSlowInEasing))
    }
    return graphicsLayer {
        translationX = direction * KoyomiSizes.SeriesTransitionOffset.toPx() * (1f - progress.value)
        alpha = 0.25f + 0.75f * progress.value
    }
}
