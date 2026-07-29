package app.koyomi.shared.reader

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class MangaReadingMode {
    @SerialName("scroll")
    Scroll,

    @SerialName("pageTurn")
    PageTurn,
}

data class MangaPageLoadProgress(
    val receivedBytes: Long,
    val totalBytes: Long?,
    val bytesPerSecond: Long,
)

@Serializable
enum class MangaPageLayout {
    @SerialName("adaptive")
    Adaptive,

    @SerialName("original")
    Original,

    @SerialName("single")
    Single,

    @SerialName("double")
    Double,
}

@Serializable
enum class MangaResolvedPageLayout {
    @SerialName("original")
    Original,

    @SerialName("single")
    Single,

    @SerialName("double")
    Double,
}

@Serializable
enum class MangaReadingDirection {
    @SerialName("rightToLeft")
    RightToLeft,

    @SerialName("leftToRight")
    LeftToRight,
}

data class MangaReaderRequestOptions(
    val pageLayout: MangaResolvedPageLayout,
    val readingDirection: MangaReadingDirection,
    val includeCoverInDoublePage: Boolean,
)

data class MangaPage(
    val index: Int,
    val label: String,
    val aspectRatio: Float,
    val sourcePageIndexes: List<Int> = listOf(index),
    val pixelWidth: Int? = null,
    val pixelHeight: Int? = null,
)

data class MangaSpread(
    val pages: List<MangaPage>,
)

fun resolveMangaSpreads(
    pages: List<MangaPage>,
    layout: MangaPageLayout,
    direction: MangaReadingDirection,
    includeCoverInDoublePage: Boolean,
    isLandscape: Boolean,
): List<MangaSpread> {
    val resolvedLayout = when (layout) {
        MangaPageLayout.Adaptive -> if (isLandscape) MangaPageLayout.Double else MangaPageLayout.Single
        else -> layout
    }

    if (resolvedLayout != MangaPageLayout.Double) {
        return pages.map { page -> MangaSpread(listOf(page)) }
    }

    val spreads = mutableListOf<MangaSpread>()
    var pageIndex = 0

    if (!includeCoverInDoublePage && pages.isNotEmpty()) {
        spreads += MangaSpread(listOf(pages.first()))
        pageIndex = 1
    }

    while (pageIndex < pages.size) {
        val pair = pages.subList(pageIndex, minOf(pageIndex + 2, pages.size))
        spreads += MangaSpread(
            pages = if (direction == MangaReadingDirection.RightToLeft) pair.reversed() else pair,
        )
        pageIndex += 2
    }

    return spreads
}

fun nextMangaSpreadIndex(
    current: Int,
    spreadCount: Int,
    delta: Int,
): Int = (current + delta).coerceIn(0, maxOf(spreadCount - 1, 0))

fun MangaPageLayout.resolve(viewportWidthDp: Float): MangaResolvedPageLayout =
    when (this) {
        MangaPageLayout.Adaptive -> if (viewportWidthDp >= 1_024f) {
            MangaResolvedPageLayout.Double
        } else {
            MangaResolvedPageLayout.Single
        }
        MangaPageLayout.Original -> MangaResolvedPageLayout.Original
        MangaPageLayout.Single -> MangaResolvedPageLayout.Single
        MangaPageLayout.Double -> MangaResolvedPageLayout.Double
    }
