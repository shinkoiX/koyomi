package app.koyomi.shared.reader

enum class MangaReadingMode {
    Scroll,
    PageTurn,
}

enum class MangaPageLayout {
    Adaptive,
    Original,
    Single,
    Double,
}

enum class MangaReadingDirection {
    RightToLeft,
    LeftToRight,
}

data class MangaPage(
    val index: Int,
    val label: String,
    val aspectRatio: Float,
    val sourcePageIndexes: List<Int> = listOf(index),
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
