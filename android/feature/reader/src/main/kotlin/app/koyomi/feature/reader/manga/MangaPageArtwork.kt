package app.koyomi.feature.reader.manga

import android.graphics.BitmapFactory
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.Image
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaSpread

internal val LocalMangaPageImages = staticCompositionLocalOf<Map<Int, ByteArray>> { emptyMap() }

@Composable
internal fun MangaSpreadArtwork(
    spread: MangaSpread,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        spread.pages.forEach { page ->
            MangaPageArtwork(
                page = page,
                modifier = if (spread.pages.size == 1) {
                    Modifier
                        .fillMaxHeight()
                        .aspectRatio(page.aspectRatio)
                } else {
                    Modifier
                        .weight(1f)
                        .fillMaxHeight()
                },
            )
        }
    }
}

@Composable
private fun MangaPageArtwork(
    page: MangaPage,
    modifier: Modifier = Modifier,
) {
    val imageBytes = LocalMangaPageImages.current[page.index]
    val image = remember(imageBytes) {
        imageBytes?.let { BitmapFactory.decodeByteArray(it, 0, it.size)?.asImageBitmap() }
    }
    if (image != null) {
        Image(
            bitmap = image,
            contentDescription = page.label,
            modifier = modifier,
            contentScale = ContentScale.Fit,
        )
        return
    }
    val accent = pageAccent(page.index)
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(KoyomiRadii.Cover))
            .background(KoyomiColors.SurfaceMangaWhite)
            .border(1.dp, KoyomiColors.BorderStrong, RoundedCornerShape(KoyomiRadii.Cover))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "GLASS HARBOR",
                color = KoyomiColors.FgSecondary,
                style = MaterialTheme.typography.labelSmall,
            )
            Text(
                text = page.label,
                color = KoyomiColors.FgTertiary,
                style = MaterialTheme.typography.labelSmall,
            )
        }
        MangaPanel(
            color = accent,
            label = if (page.index == 0) "CHAPTER 01" else "SFX",
            modifier = Modifier
                .fillMaxWidth()
                .weight(1.35f),
        )
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            MangaPanel(
                color = KoyomiColors.SurfaceMuted,
                label = "…",
                modifier = Modifier
                    .fillMaxHeight()
                    .weight(0.82f),
            )
            MangaPanel(
                color = accent.copy(alpha = 0.35f),
                label = "!",
                modifier = Modifier
                    .fillMaxHeight()
                    .weight(1.18f),
            )
        }
        MangaPanel(
            color = KoyomiColors.FgPrimary.copy(alpha = 0.9f),
            label = "${page.index + 1}",
            lightText = true,
            modifier = Modifier
                .fillMaxWidth()
                .weight(0.78f),
        )
    }
}

@Composable
private fun MangaPanel(
    color: Color,
    label: String,
    modifier: Modifier = Modifier,
    lightText: Boolean = false,
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(KoyomiRadii.Control))
            .background(color)
            .border(
                width = 1.dp,
                color = KoyomiColors.FgPrimary.copy(alpha = 0.14f),
                shape = RoundedCornerShape(KoyomiRadii.Control),
            ),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            color = if (lightText) KoyomiColors.Surface else KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.titleLarge,
        )
        Spacer(Modifier.fillMaxSize())
    }
}

private fun pageAccent(index: Int): Color = when (index % 4) {
    0 -> KoyomiColors.AccentSoft
    1 -> KoyomiColors.SurfaceMangaGray
    2 -> KoyomiColors.DefaultCoverIndigoBackground.copy(alpha = 0.45f)
    else -> KoyomiColors.DefaultCoverOchreBackground.copy(alpha = 0.4f)
}
