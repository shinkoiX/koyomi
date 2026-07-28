package app.koyomi.core.designsystem

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.sp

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
        Box(
            modifier = Modifier
                .fillMaxHeight()
                .width(9.dp)
                .background(colors.spine),
        )
        Box(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxSize()
                .padding(start = 18.dp, top = 18.dp, end = 12.dp, bottom = 18.dp),
        ) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth()
                    .height(1.dp)
                    .background(colors.rule),
            )
            if (showTitle) {
                Text(
                    text = title,
                    modifier = Modifier
                        .align(Alignment.Center)
                        .padding(horizontal = 4.dp),
                    color = colors.foreground,
                    fontFamily = FontFamily.Serif,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    lineHeight = 17.sp,
                    maxLines = 4,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center,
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
