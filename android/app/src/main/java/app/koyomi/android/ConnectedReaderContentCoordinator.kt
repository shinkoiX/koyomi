package app.koyomi.android

import app.koyomi.android.data.ConnectedServices
import app.koyomi.shared.network.EpubReaderChaptersDto
import app.koyomi.shared.network.EpubReaderDto
import kotlinx.coroutines.CoroutineScope

internal fun createConnectedReaderContentCoordinator(
    scope: CoroutineScope,
    connectedServices: () -> ConnectedServices?,
    snapshotRepository: ReaderSnapshotRepository,
    onProgressProjectionChanged: suspend () -> Unit,
    readerFailureMessage: () -> String,
    mangaPageFailureMessage: () -> String,
    onStateChange: (ReaderContentUiState) -> Unit,
) = ReaderContentCoordinator(
    scope = scope,
    loadEpubReader = { bookId, chapterId ->
        checkNotNull(connectedServices()).apiClient.getEpubReader(bookId, chapterId)
    },
    loadEpubReaders = { bookId, chapterIds ->
        checkNotNull(connectedServices()).apiClient
            .getEpubReaderChapters(bookId, chapterIds)
            .toReaders()
    },
    loadMangaReader = { bookId, volumeId, options ->
        checkNotNull(connectedServices()).apiClient.getMangaReader(bookId, volumeId, options)
    },
    loadReaderCacheSettings = {
        checkNotNull(connectedServices()).apiClient.getReaderCacheSettings()
    },
    loadBytes = { pathOrUrl, onProgress ->
        checkNotNull(connectedServices()).apiClient.getBytes(pathOrUrl, onProgress)
    },
    loadReadingProgress = { bookId ->
        checkNotNull(connectedServices()).apiClient.getReadingProgress(bookId)
            ?.toReaderPosition()
    },
    saveReadingProgress = { position, expectedUpdatedAt ->
        checkNotNull(connectedServices()).apiClient.updateReadingProgress(
            bookId = position.bookId,
            request = position.toUpdateRequest(expectedUpdatedAt),
        ).toReaderPosition()
    },
    snapshotServerId = { connectedServices()?.profile?.id },
    snapshotRepository = snapshotRepository,
    onProgressProjectionChanged = onProgressProjectionChanged,
    readerFailureMessage = readerFailureMessage,
    mangaPageFailureMessage = mangaPageFailureMessage,
    onStateChange = onStateChange,
)

private fun EpubReaderChaptersDto.toReaders(): List<EpubReaderDto> =
    chapterContents.map { chapter ->
        EpubReaderDto(
            bookId = bookId,
            contentRevision = contentRevision,
            title = title,
            author = author,
            chapters = chapters,
            navigation = navigation,
            selectedChapterId = chapter.chapterId,
            selectedChapterTitle = chapter.chapterTitle,
            chapterParagraphs = chapter.chapterParagraphs,
            bookStylesheet = bookStylesheet,
        )
    }
