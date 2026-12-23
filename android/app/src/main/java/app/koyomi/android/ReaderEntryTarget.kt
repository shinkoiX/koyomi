package app.koyomi.android

import app.koyomi.feature.catalog.CatalogEntry
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.ReaderPosition

internal fun ReaderContentUiState.resolveEntry(entry: CatalogEntry): ReaderPosition? {
    val request = request ?: return null
    val manga = mangaReader
    val epub = epubReader
    val contentId = manga?.selectedVolumeId ?: epub?.selectedChapterId
    if (entry.chapterId != contentId) return null
    val revision = manga?.contentRevision ?: epub?.contentRevision ?: return null
    val offset = when (request.mangaOptions.readingDirection) {
        MangaReadingDirection.RightToLeft -> if (entry.side == "left") 1f else 0f
        MangaReadingDirection.LeftToRight -> if (entry.side == "right") 1f else 0f
    }
    val units = manga?.volumes ?: epub?.chapters.orEmpty()
    val unitIndex = units.indexOfFirst { it.id == contentId }
    if (unitIndex < 0) return null
    val last = manga?.pages?.lastOrNull()?.sourcePageIndexes?.maxOrNull()
        ?: epub?.chapterParagraphs?.lastIndex ?: return null
    if (entry.index !in 0..last) return null
    val progress = entry.index.toFloat() / last.coerceAtLeast(1)
    return ReaderPosition(
        bookId = request.bookId,
        contentId = entry.chapterId,
        contentRevision = revision,
        contentTitle = manga?.selectedVolumeTitle ?: epub?.selectedChapterTitle.orEmpty(),
        anchorIndex = entry.index,
        anchorOffsetPx = offset,
        bookProgress = (unitIndex + progress) / units.size,
        contentProgress = progress,
    )
}
