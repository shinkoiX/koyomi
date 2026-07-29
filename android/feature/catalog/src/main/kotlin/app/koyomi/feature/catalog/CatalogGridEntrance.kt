package app.koyomi.feature.catalog

import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

private const val catalogGridEntranceDurationMillis = 220
private const val catalogGridEntranceLimit = 12
private const val catalogGridEntranceDelayStepMillis = 18L

@Composable
internal fun CatalogGridEntrance(
    index: Int,
    animationsEnabled: Boolean,
    content: @Composable () -> Unit,
) {
    val delayMillis = catalogGridEntranceDelayMillis(index)
    if (delayMillis == null) {
        content()
        return
    }

    var entered by remember(index) { mutableStateOf(false) }
    val progress by animateFloatAsState(
        targetValue = if (entered || !animationsEnabled) 1f else 0f,
        animationSpec = if (animationsEnabled) {
            tween(
                durationMillis = catalogGridEntranceDurationMillis,
                easing = LinearOutSlowInEasing,
            )
        } else {
            snap()
        },
        label = "Catalog grid item entrance",
    )
    val initialOffset = with(LocalDensity.current) { 10.dp.toPx() }

    LaunchedEffect(index, animationsEnabled) {
        if (animationsEnabled) delay(delayMillis)
        entered = true
    }

    Box(
        modifier = Modifier.graphicsLayer {
            compositingStrategy = CompositingStrategy.ModulateAlpha
            alpha = progress
            translationY = initialOffset * (1f - progress)
        },
    ) {
        content()
    }
}

internal fun catalogGridEntranceDelayMillis(index: Int): Long? {
    val normalizedIndex = index.coerceAtLeast(0)
    return if (normalizedIndex < catalogGridEntranceLimit) {
        normalizedIndex * catalogGridEntranceDelayStepMillis
    } else {
        null
    }
}
