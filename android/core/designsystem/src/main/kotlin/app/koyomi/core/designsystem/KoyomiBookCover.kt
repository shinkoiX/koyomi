package app.koyomi.core.designsystem

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.Dp
import android.graphics.Paint
import android.graphics.Typeface
import kotlin.math.floor

enum class KoyomiCoverPalette {
    Walnut,
    Forest,
    Ink,
    Rose,
    Ochre,
    Slate,
    Clay,
    Indigo,
}

private data class CoverColors(
    val background: Color,
    val foreground: Color,
    val rule: Color,
    val spine: Color,
)

@Composable
fun KoyomiBookCover(
    title: String,
    palette: KoyomiCoverPalette,
    modifier: Modifier = Modifier,
    coverUrl: String = "",
    showTitle: Boolean = true,
    cornerRadius: Dp = KoyomiRadii.Cover,
    overlay: @Composable BoxScope.() -> Unit = {},
) {
    val colors = palette.colors()
    val shape = RoundedCornerShape(cornerRadius)
    val imageLoader = LocalKoyomiCoverImageLoader.current
    val coverImage by produceState<ImageBitmap?>(
        initialValue = null,
        key1 = coverUrl,
        key2 = imageLoader,
    ) {
        value = null
        if (coverUrl.isNotBlank()) {
            value = imageLoader?.load(coverUrl)
        }
    }

    Box(
        modifier = modifier
            .clip(shape)
            .background(colors.background)
            .border(1.dp, KoyomiColors.BorderSubtle, shape),
    ) {
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            Box(
                modifier = Modifier
                    .align(Alignment.CenterEnd)
                    .fillMaxHeight()
                    .fillMaxWidth(0.18f)
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(Color.Transparent, colors.spine),
                        ),
                    ),
            )
            Box(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .offset(
                        x = maxWidth * 0.12f,
                        y = -(maxHeight * 0.10f),
                    )
                    .width(maxWidth * 0.34f)
                    .height(1.dp)
                    .background(colors.rule),
            )
            if (showTitle) {
                DefaultBookCoverTitle(
                    title = title,
                    color = colors.foreground,
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .offset(x = -(maxWidth * 0.08f))
                        .width(maxWidth * 0.40f)
                        .fillMaxHeight(0.84f),
                )
            }
        }
        AnimatedVisibility(
            visible = coverImage != null,
            enter = fadeIn(tween(KoyomiDurations.Fast.toInt())),
        ) {
            coverImage?.let { image ->
                Image(
                    bitmap = image,
                    contentDescription = title.ifBlank { null },
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
            }
        }
        overlay()
    }
}

@Composable
private fun DefaultBookCoverTitle(
    title: String,
    color: Color,
    modifier: Modifier = Modifier,
) {
    val presentation = createDefaultBookCoverPresentation(title)
    Canvas(
        modifier = modifier.semantics { contentDescription = title },
    ) {
        val fontSize = defaultCoverTitleFontSize(
            areaWidth = size.width,
            areaHeight = size.height,
            estimatedLineCount = presentation.estimatedLineCount,
        )
        if (fontSize <= 0f) return@Canvas

        val lineHeight = fontSize * 1.4f
        val charactersPerColumn = floor(size.height / lineHeight).toInt().coerceAtLeast(1)
        val columns = presentation.titleLines.flatMap { line ->
            line.toCodePointStrings().chunked(charactersPerColumn)
        }
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.color = color.toArgb()
            textSize = fontSize
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        val baselineOffset = -paint.fontMetrics.ascent

        drawIntoCanvas { canvas ->
            columns.forEachIndexed { columnIndex, characters ->
                val x = size.width - fontSize / 2f - columnIndex * lineHeight
                if (x < -fontSize) return@forEachIndexed
                characters.forEachIndexed { characterIndex, character ->
                    val y = characterIndex * lineHeight + baselineOffset
                    canvas.nativeCanvas.drawText(character, x, y, paint)
                }
            }
        }
    }
}

private fun String.toCodePointStrings(): List<String> =
    codePoints().toArray().map { codePoint -> String(Character.toChars(codePoint)) }

private fun KoyomiCoverPalette.colors() = when (this) {
    KoyomiCoverPalette.Walnut -> CoverColors(
        KoyomiColors.DefaultCoverWalnutBackground,
        KoyomiColors.DefaultCoverWalnutForeground,
        KoyomiColors.DefaultCoverWalnutRule,
        KoyomiColors.DefaultCoverWalnutSpine,
    )
    KoyomiCoverPalette.Forest -> CoverColors(
        KoyomiColors.DefaultCoverForestBackground,
        KoyomiColors.DefaultCoverForestForeground,
        KoyomiColors.DefaultCoverForestRule,
        KoyomiColors.DefaultCoverForestSpine,
    )
    KoyomiCoverPalette.Ink -> CoverColors(
        KoyomiColors.DefaultCoverInkBackground,
        KoyomiColors.DefaultCoverInkForeground,
        KoyomiColors.DefaultCoverInkRule,
        KoyomiColors.DefaultCoverInkSpine,
    )
    KoyomiCoverPalette.Rose -> CoverColors(
        KoyomiColors.DefaultCoverRoseBackground,
        KoyomiColors.DefaultCoverRoseForeground,
        KoyomiColors.DefaultCoverRoseRule,
        KoyomiColors.DefaultCoverRoseSpine,
    )
    KoyomiCoverPalette.Ochre -> CoverColors(
        KoyomiColors.DefaultCoverOchreBackground,
        KoyomiColors.DefaultCoverOchreForeground,
        KoyomiColors.DefaultCoverOchreRule,
        KoyomiColors.DefaultCoverOchreSpine,
    )
    KoyomiCoverPalette.Slate -> CoverColors(
        KoyomiColors.DefaultCoverSlateBackground,
        KoyomiColors.DefaultCoverSlateForeground,
        KoyomiColors.DefaultCoverSlateRule,
        KoyomiColors.DefaultCoverSlateSpine,
    )
    KoyomiCoverPalette.Clay -> CoverColors(
        KoyomiColors.DefaultCoverClayBackground,
        KoyomiColors.DefaultCoverClayForeground,
        KoyomiColors.DefaultCoverClayRule,
        KoyomiColors.DefaultCoverClaySpine,
    )
    KoyomiCoverPalette.Indigo -> CoverColors(
        KoyomiColors.DefaultCoverIndigoBackground,
        KoyomiColors.DefaultCoverIndigoForeground,
        KoyomiColors.DefaultCoverIndigoRule,
        KoyomiColors.DefaultCoverIndigoSpine,
    )
}
