package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlurEffect
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntSize
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRatios
import app.koyomi.core.designsystem.KoyomiSizes
import kotlin.math.ceil

internal val LocalVolumeMenuBackdrop = staticCompositionLocalOf<VolumeMenuBackdrop?> { null }

internal class VolumeMenuBackdrop(
    val source: GraphicsLayer,
    val blur: BlurEffect,
    val margin: Int,
) {
    var origin by mutableStateOf(Offset.Zero)
}

@Composable
internal fun rememberVolumeMenuBackdrop(bookType: CatalogBookType): VolumeMenuBackdrop? {
    if (bookType != CatalogBookType.Manga) return null
    val radius = with(LocalDensity.current) { KoyomiSizes.VolumeMenuBlur.toPx() }
    val blur = remember(radius) { BlurEffect(radius, radius, TileMode.Clamp) }
    if (!blur.isSupported()) return null
    val source = rememberGraphicsLayer()
    return remember(source, blur) {
        VolumeMenuBackdrop(source, blur, ceil(radius * 3).toInt())
    }
}

internal fun Modifier.captureVolumeMenuBackdrop(backdrop: VolumeMenuBackdrop?): Modifier {
    if (backdrop == null) return this
    return onGloballyPositioned { backdrop.origin = it.localToScreen(Offset.Zero) }
        .drawWithContent {
            backdrop.source.record { this@drawWithContent.drawContent() }
            drawLayer(backdrop.source)
        }
}

// The popup lives in a separate window. Sample only its bounds plus the blur margin.
internal fun Modifier.volumeMenuSurface(opacity: Float): Modifier = composed {
    val backdrop = LocalVolumeMenuBackdrop.current
        ?: return@composed Modifier.background(KoyomiColors.Surface)
    var origin by remember { mutableStateOf(Offset.Zero) }
    Modifier.onGloballyPositioned { origin = it.localToScreen(Offset.Zero) }
        .drawWithCache {
            val margin = backdrop.margin
            val offset = backdrop.origin - origin
            val bounds = IntSize(
                ceil(size.width).toInt() + margin * 2,
                ceil(size.height).toInt() + margin * 2,
            )
            val sample = obtainGraphicsLayer().apply {
                renderEffect = backdrop.blur
                colorFilter = ColorFilter.colorMatrix(volumeMenuColorMatrix())
            }
            onDrawBehind {
                sample.record(size = bounds) {
                    translate(offset.x + margin, offset.y + margin) {
                        drawLayer(backdrop.source)
                    }
                }
                translate(-margin.toFloat(), -margin.toFloat()) { drawLayer(sample) }
                drawRect(KoyomiColors.Surface.copy(alpha = opacity))
            }
        }
}

internal fun volumeMenuColorMatrix(): ColorMatrix {
    // Normalize contrast around white, matching contrast(c) brightness(2 / (1 + c)) on Web.
    val contrast = KoyomiRatios.VolumeMenuContrast
    val scale = 2f * contrast / (1f + contrast)
    return ColorMatrix().apply {
        setToSaturation(KoyomiRatios.VolumeMenuSaturation)
        for (row in 0..2) {
            for (column in 0..2) this[row, column] *= scale
            this[row, 4] = 255f * (1f - scale)
        }
    }
}
