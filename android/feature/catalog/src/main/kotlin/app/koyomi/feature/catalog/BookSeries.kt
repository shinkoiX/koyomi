package app.koyomi.feature.catalog

internal data class BookSeries(
    val selected: CatalogChapter?,
    val volumes: List<CatalogChapter>,
    val related: List<SeriesBook>,
    val currentIndex: Int,
) {
    fun directionTo(targetId: String): Int {
        val nextIndex = if (volumes.isNotEmpty()) {
            volumes.indexOfFirst { it.id == targetId }
        } else {
            related.indexOfFirst { it.id == targetId }
        }
        return if (nextIndex < 0) 0 else nextIndex.compareTo(currentIndex)
    }

    fun firstVisibleIndex(visibleCount: Int): Int =
        (currentIndex - visibleCount / 3).coerceAtLeast(0)
}

internal fun detailSeries(
    book: CatalogBook,
    chapters: List<CatalogChapter>,
    series: List<SeriesBook>,
    selectedVolumeId: String?,
    currentVolumeId: String?,
): BookSeries {
    val volumes = if (book.type == CatalogBookType.Manga) chapters.sortedBy { it.order } else emptyList()
    val selected = volumes.find { it.id == selectedVolumeId }
        ?: volumes.find { it.id == currentVolumeId }
        ?: volumes.firstOrNull()
    if (volumes.size > 1) {
        return BookSeries(selected, volumes, emptyList(), volumes.indexOf(selected))
    }
    val currentIndex = series.indexOfFirst { it.id == book.id }
    val related = if (series.size > 1 && currentIndex >= 0) series else emptyList()
    return BookSeries(selected, emptyList(), related, currentIndex)
}
