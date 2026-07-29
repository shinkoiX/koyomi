package app.koyomi.core.designsystem

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale

private data class LoadedCoverPresentation(
    val result: KoyomiCoverImageResult,
    val animateAppearance: Boolean,
)

@Composable
internal fun KoyomiLoadedCoverImage(
    title: String,
    request: KoyomiCoverImageRequest,
    imageLoader: KoyomiCoverImageLoader,
    animationsEnabled: Boolean,
) {
    val cachedResult = remember(request, imageLoader) {
        imageLoader.peek(request)
    }
    val currentAnimationsEnabled by rememberUpdatedState(animationsEnabled)
    val presentation by produceState<LoadedCoverPresentation?>(
        initialValue = cachedResult?.let { result ->
            LoadedCoverPresentation(result, animateAppearance = false)
        },
        key1 = request,
        key2 = imageLoader,
    ) {
        if (cachedResult == null) {
            value = imageLoader.load(request)?.let { result ->
                LoadedCoverPresentation(
                    result = result,
                    animateAppearance =
                        result.source == KoyomiCoverImageSource.Network &&
                            currentAnimationsEnabled,
                )
            }
        }
    }
    val loaded = presentation ?: return
    val alpha = remember(loaded.result.image) {
        Animatable(if (loaded.animateAppearance) 0f else 1f)
    }

    LaunchedEffect(
        loaded.result.image,
        loaded.animateAppearance,
        animationsEnabled,
    ) {
        if (loaded.animateAppearance && animationsEnabled && alpha.value < 1f) {
            alpha.animateTo(
                targetValue = 1f,
                animationSpec = tween(KoyomiDurations.Fast.toInt()),
            )
        } else {
            alpha.snapTo(1f)
        }
    }

    Image(
        bitmap = loaded.result.image,
        contentDescription = title.ifBlank { null },
        contentScale = ContentScale.Crop,
        modifier = Modifier
            .fillMaxSize()
            .graphicsLayer { this.alpha = alpha.value },
    )
}
