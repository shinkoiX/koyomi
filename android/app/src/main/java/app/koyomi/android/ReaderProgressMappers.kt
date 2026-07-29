package app.koyomi.android

import app.koyomi.shared.network.ReadingProgressDto
import app.koyomi.shared.network.ReaderChapterDto
import app.koyomi.shared.network.UpdateReadingProgressRequestDto
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition

internal fun ReadingProgressDto.toReaderPosition() = ReaderPosition(
    bookId = bookId,
    contentId = chapterId,
    contentTitle = chapterTitle,
    contentRevision = contentRevision,
    anchorIndex = paragraphIndex,
    anchorOffsetPx = paragraphOffsetPx,
    contentProgress = chapterProgress,
    bookProgress = bookProgress,
)

internal fun ReaderPosition.toUpdateRequest() = UpdateReadingProgressRequestDto(
    chapterId = contentId,
    chapterTitle = contentTitle,
    contentRevision = contentRevision,
    paragraphIndex = anchorIndex,
    paragraphOffsetPx = anchorOffsetPx,
    chapterProgress = contentProgress,
    bookProgress = bookProgress,
)

internal fun ReaderChapterDto.toReaderContentItem() = ReaderContentItem(
    id = id,
    title = title,
    order = order,
    isCompleted = isCompleted,
    majorTitle = majorTitle,
    pageCount = pageCount,
    coverThumbnail = coverThumbnail,
)
