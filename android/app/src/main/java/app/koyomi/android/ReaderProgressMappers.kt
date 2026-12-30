package app.koyomi.android

import app.koyomi.shared.network.ReadingProgressDto
import app.koyomi.shared.network.ReaderChapterDto
import app.koyomi.shared.network.SeriesBookDto
import app.koyomi.shared.network.UpdateReadingProgressRequestDto
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderEntry
import app.koyomi.shared.reader.ReaderSeriesVolumeItem
import app.koyomi.shared.network.NavigationEntryDto
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive

internal fun ReadingProgressDto.toReaderPosition() = ReaderPosition(
    bookId = bookId,
    contentId = chapterId,
    contentTitle = chapterTitle,
    contentRevision = contentRevision,
    anchorIndex = paragraphIndex,
    anchorOffsetPx = paragraphOffsetPx,
    contentProgress = chapterProgress,
    bookProgress = bookProgress,
    updatedAt = updatedAt,
)

internal fun ReaderPosition.toUpdateRequest(expectedUpdatedAt: String?) =
    UpdateReadingProgressRequestDto(
        chapterId = contentId,
        chapterTitle = contentTitle,
        contentRevision = contentRevision,
        paragraphIndex = anchorIndex,
        paragraphOffsetPx = anchorOffsetPx,
        chapterProgress = contentProgress,
        bookProgress = bookProgress,
        expectedUpdatedAt = expectedUpdatedAt?.let(::JsonPrimitive) ?: JsonNull,
    )

internal fun ReaderChapterDto.toReaderContentItem() = ReaderContentItem(
    id = id,
    title = title,
    order = order,
    isCompleted = isCompleted,
    majorTitle = majorTitle,
    pageCount = pageCount,
    coverThumbnail = coverThumbnail,
    entries = navigation.map { it.toReaderEntry() },
    volumeNumber = volume?.number,
    volumeSubtitle = volume?.subtitle,
)

internal fun NavigationEntryDto.toReaderEntry() = ReaderEntry(chapterId, title, index, side)

internal fun SeriesBookDto.toReaderSeriesVolumeItem(currentBookId: String) = ReaderSeriesVolumeItem(
    id = id,
    title = title,
    coverThumbnail = coverThumbnail.takeIf { it.isNotBlank() },
    volumeNumber = volume?.number,
    volumeSubtitle = volume?.subtitle,
    isActive = id == currentBookId,
)
