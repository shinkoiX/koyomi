package app.koyomi.feature.catalog

sealed interface CatalogChapterDirectoryItem {
    data class Chapter(
        val chapter: CatalogChapter,
    ) : CatalogChapterDirectoryItem

    data class Group(
        val id: String,
        val title: String,
        val chapters: List<CatalogChapter>,
    ) : CatalogChapterDirectoryItem
}

fun groupCatalogChapters(
    chapters: List<CatalogChapter>,
): List<CatalogChapterDirectoryItem> = buildList {
    chapters.sortedBy(CatalogChapter::order).forEach { chapter ->
        val majorTitle = chapter.majorTitle
        val previousItem = lastOrNull()
        if (
            majorTitle != null &&
            previousItem is CatalogChapterDirectoryItem.Group &&
            previousItem.title == majorTitle
        ) {
            removeAt(lastIndex)
            add(previousItem.copy(chapters = previousItem.chapters + chapter))
        } else if (majorTitle != null) {
            add(
                CatalogChapterDirectoryItem.Group(
                    id = "$majorTitle:${chapter.id}",
                    title = majorTitle,
                    chapters = listOf(chapter),
                ),
            )
        } else {
            add(CatalogChapterDirectoryItem.Chapter(chapter))
        }
    }
}
