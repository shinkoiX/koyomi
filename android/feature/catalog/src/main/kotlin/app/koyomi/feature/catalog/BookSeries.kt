package app.koyomi.feature.catalog

internal data class BookSeries(
    val selected: CatalogChapter?,
    val siblings: List<CatalogChapter>,
    val related: List<SeriesBook>,
)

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
    val siblings = afterCurrent(volumes) { it.id == selected?.id }
    return BookSeries(
        selected = selected,
        siblings = siblings,
        related = if (siblings.isEmpty()) afterCurrent(series) { it.id == book.id } else emptyList(),
    )
}

internal fun <T> afterCurrent(items: List<T>, isCurrent: (T) -> Boolean): List<T> {
    val index = items.indexOfFirst(isCurrent)
    if (index < 0) return emptyList()
    return items.drop(index + 1) + items.take(index)
}
