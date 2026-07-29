package app.koyomi.core.designsystem

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

private const val coverRotationIntervalMillis = 12_000L
private const val coverRotationFadeMillis = 1_400
private const val coverRotationStaggerMillis = 200L
private const val coverRotationStaggerSlots = 8
private const val collageCoverCount = 4

internal data class RotatingCover(
    val url: String,
    val palette: KoyomiCoverPalette,
)

@Composable
fun KoyomiCoverCollage(
    title: String,
    coverUrls: List<String>,
    palettes: List<KoyomiCoverPalette>,
    modifier: Modifier = Modifier,
    animationsEnabled: Boolean = true,
) {
    val candidates = remember(coverUrls, palettes) {
        rotatingCoverCandidates(coverUrls, palettes)
    }
    val rounds = remember(candidates) {
        candidates.chunked(collageCoverCount).map(::fillCoverRound)
    }
    var activeRoundIndex by remember(rounds) { mutableIntStateOf(0) }
    val lifecycleOwner = LocalLifecycleOwner.current

    if (candidates.none { it.url.isNotBlank() }) {
        KoyomiBookCover(
            title = title,
            palette = defaultBookCoverPalette(title),
            modifier = modifier,
            animationsEnabled = animationsEnabled,
        )
        return
    }

    LaunchedEffect(rounds, lifecycleOwner, animationsEnabled) {
        if (rounds.size < 2 || !animationsEnabled) return@LaunchedEffect
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                delay(coverRotationIntervalMillis)
                activeRoundIndex = (activeRoundIndex + 1) % rounds.size
            }
        }
    }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(KoyomiRadii.Cover))
            .background(KoyomiColors.SurfaceMuted)
            .border(1.dp, KoyomiColors.BorderSubtle, RoundedCornerShape(KoyomiRadii.Cover)),
    ) {
        Crossfade(
            targetState = activeRoundIndex,
            animationSpec = if (animationsEnabled) {
                tween(
                    durationMillis = coverRotationFadeMillis,
                    easing = LinearOutSlowInEasing,
                )
            } else {
                snap()
            },
            label = "Shelf cover rotation",
        ) { roundIndex ->
            CoverGrid(
                covers = rounds.getOrElse(roundIndex) { fallbackCoverRound },
                animationsEnabled = animationsEnabled,
            )
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            KoyomiColors.Surface.copy(alpha = 0.05f),
                            KoyomiColors.Surface.copy(alpha = 0f),
                            KoyomiColors.Overlay.copy(alpha = 0.08f),
                        ),
                    ),
                ),
        )
    }
}

@Composable
fun KoyomiCoverSlideshow(
    title: String,
    coverUrls: List<String>,
    palettes: List<KoyomiCoverPalette>,
    staggerIndex: Int,
    modifier: Modifier = Modifier,
    animationsEnabled: Boolean = true,
) {
    val candidates = remember(coverUrls, palettes) {
        rotatingCoverCandidates(coverUrls, palettes)
    }
    val playbackSeed = remember { System.currentTimeMillis() }
    var activeCoverIndex by remember(candidates) { mutableIntStateOf(0) }
    val lifecycleOwner = LocalLifecycleOwner.current

    LaunchedEffect(candidates, playbackSeed, staggerIndex, lifecycleOwner, animationsEnabled) {
        if (candidates.size < 2 || !animationsEnabled) return@LaunchedEffect
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            delay(
                playbackSeed.mod(coverRotationIntervalMillis) +
                    staggerIndex.mod(coverRotationStaggerSlots) * coverRotationStaggerMillis,
            )
            while (true) {
                activeCoverIndex = (activeCoverIndex + 1) % candidates.size
                delay(coverRotationIntervalMillis)
            }
        }
    }

    Crossfade(
        targetState = activeCoverIndex,
        modifier = modifier.background(KoyomiColors.SurfaceMuted),
        animationSpec = if (animationsEnabled) {
            tween(
                durationMillis = coverRotationFadeMillis,
                easing = LinearOutSlowInEasing,
            )
        } else {
            snap()
        },
        label = "Collection cover rotation",
    ) { coverIndex ->
        val cover = candidates.getOrElse(coverIndex) { fallbackCover }
        KoyomiBookCover(
            title = title,
            palette = cover.palette,
            coverUrl = cover.url,
            modifier = Modifier.fillMaxSize(),
            showTitle = cover.url.isBlank(),
            animationsEnabled = animationsEnabled,
        )
    }
}

@Composable
private fun CoverGrid(
    covers: List<RotatingCover>,
    animationsEnabled: Boolean,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(2.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        repeat(2) { row ->
            Row(
                modifier = Modifier.weight(1f),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                repeat(2) { column ->
                    val cover = covers[row * 2 + column]
                    KoyomiBookCover(
                        title = "",
                        palette = cover.palette,
                        coverUrl = cover.url,
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                        showTitle = false,
                        cornerRadius = 3.dp,
                        animationsEnabled = animationsEnabled,
                    )
                }
            }
        }
    }
}

internal fun rotatingCoverCandidates(
    coverUrls: List<String>,
    palettes: List<KoyomiCoverPalette>,
): List<RotatingCover> {
    val candidates = coverUrls.mapIndexedNotNull { index, url ->
        url.trim().takeIf(String::isNotEmpty)?.let { normalizedUrl ->
            RotatingCover(
                url = normalizedUrl,
                palette = palettes.getOrElse(index) { KoyomiCoverPalette.Slate },
            )
        }
    }.distinctBy(RotatingCover::url)

    return candidates.ifEmpty {
        palettes.ifEmpty { listOf(KoyomiCoverPalette.Slate) }
            .map { palette -> RotatingCover(url = "", palette = palette) }
    }
}

internal fun fillCoverRound(covers: List<RotatingCover>): List<RotatingCover> =
    if (covers.isEmpty()) {
        fallbackCoverRound
    } else {
        List(collageCoverCount) { index -> covers[index % covers.size] }
    }

private val fallbackCover = RotatingCover("", KoyomiCoverPalette.Slate)
private val fallbackCoverRound = List(collageCoverCount) { fallbackCover }
