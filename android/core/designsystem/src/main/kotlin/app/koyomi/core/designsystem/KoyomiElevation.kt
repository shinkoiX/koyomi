package app.koyomi.core.designsystem

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

fun Modifier.koyomiShadow(
    elevation: Dp,
    shape: Shape,
): Modifier = shadow(
    elevation = elevation,
    shape = shape,
    clip = false,
    ambientColor = KoyomiColors.Overlay.copy(alpha = 0.16f),
    spotColor = KoyomiColors.Overlay.copy(alpha = 0.20f),
)

@Composable
fun Modifier.koyomiBookSelectionSurface(
    emphasized: Boolean,
    dimmed: Boolean = false,
): Modifier {
    val emphasis = animateFloatAsState(
        targetValue = if (emphasized) 1f else 0f,
        animationSpec = tween(KoyomiDurations.Fast.toInt()),
        label = "Book surface emphasis",
    )
    val contentAlpha = animateFloatAsState(
        targetValue = if (dimmed && !emphasized) 0.82f else 1f,
        animationSpec = tween(KoyomiDurations.Fast.toInt()),
        label = "Book surface alpha",
    )
    val shape = RoundedCornerShape(KoyomiRadii.Cover)

    return graphicsLayer {
        val progress = emphasis.value
        alpha = contentAlpha.value
        translationX = -1.dp.toPx() * progress
        translationY = -1.dp.toPx() * progress
        scaleX = 1f - 0.01f * progress
        scaleY = 1f - 0.01f * progress
        shadowElevation = 2.dp.toPx() + 8.dp.toPx() * progress
        this.shape = shape
        clip = false
        compositingStrategy = CompositingStrategy.ModulateAlpha
        ambientShadowColor = KoyomiColors.Overlay.copy(alpha = 0.16f)
        spotShadowColor = KoyomiColors.Overlay.copy(alpha = 0.20f)
    }
}
