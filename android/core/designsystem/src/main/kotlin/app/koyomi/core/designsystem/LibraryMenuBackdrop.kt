package app.koyomi.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import kotlin.math.ceil

@Composable
fun KoyomiLibraryShell(
    navigation: KoyomiAppNavigation,
    modifier: Modifier = Modifier,
    hideFloatingNavigation: Boolean = false,
    content: @Composable (isWide: Boolean) -> Unit,
) {
    val backdrop = rememberLibraryMenuBackdrop()
    CompositionLocalProvider(LocalLibraryMenuBackdrop provides backdrop) {
        KoyomiAppShell(
            navigation = navigation,
            modifier = modifier.captureLibraryMenuBackdrop(backdrop),
            hideFloatingNavigation = hideFloatingNavigation,
            content = content,
        )
    }
}

private val LocalLibraryMenuBackdrop = staticCompositionLocalOf<LibraryMenuBackdrop?> { null }

private class LibraryMenuBackdrop(
    val source: GraphicsLayer,
    val blur: BlurEffect,
    val margin: Int,
) {
    var activeMenus by mutableIntStateOf(0)
    var origin by mutableStateOf(Offset.Zero)
}

@Composable
private fun rememberLibraryMenuBackdrop(): LibraryMenuBackdrop? {
    val radius = with(LocalDensity.current) { KoyomiSizes.LibraryMenuBlur.toPx() }
    val blur = remember(radius) { BlurEffect(radius, radius, TileMode.Clamp) }
    if (!blur.isSupported()) return null
    val source = rememberGraphicsLayer()
    return remember(source, blur) {
        LibraryMenuBackdrop(source, blur, ceil(radius * 3).toInt())
    }
}

private fun Modifier.captureLibraryMenuBackdrop(backdrop: LibraryMenuBackdrop?): Modifier {
    if (backdrop == null) return this
    return onGloballyPositioned { backdrop.origin = it.localToScreen(Offset.Zero) }
        .drawWithContent {
            if (backdrop.activeMenus == 0) {
                drawContent()
            } else {
                backdrop.source.record { this@drawWithContent.drawContent() }
                drawLayer(backdrop.source)
            }
        }
}

// The popup lives in a separate window. Sample only its bounds plus the blur margin.
internal fun Modifier.libraryMenuSurface(): Modifier = composed {
    val backdrop = LocalLibraryMenuBackdrop.current
        ?: return@composed Modifier.background(KoyomiColors.Surface)
    DisposableEffect(backdrop) {
        backdrop.activeMenus++
        onDispose { backdrop.activeMenus-- }
    }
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
                colorFilter = ColorFilter.colorMatrix(libraryMenuColorMatrix())
            }
            onDrawBehind {
                sample.record(size = bounds) {
                    translate(offset.x + margin, offset.y + margin) {
                        drawLayer(backdrop.source)
                    }
                }
                translate(-margin.toFloat(), -margin.toFloat()) { drawLayer(sample) }
                drawRect(KoyomiColors.Surface.copy(alpha = KoyomiRatios.LibraryMenuGridOpacity))
            }
        }
}

internal fun libraryMenuColorMatrix(): ColorMatrix {
    // Normalize contrast around white, matching contrast(c) brightness(2 / (1 + c)) on Web.
    val contrast = KoyomiRatios.LibraryMenuContrast
    val scale = 2f * contrast / (1f + contrast)
    return ColorMatrix().apply {
        setToSaturation(KoyomiRatios.LibraryMenuSaturation)
        for (row in 0..2) {
            for (column in 0..2) this[row, column] *= scale
            this[row, 4] = 255f * (1f - scale)
        }
    }
}
