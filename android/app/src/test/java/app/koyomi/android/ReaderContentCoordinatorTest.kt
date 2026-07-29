package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.network.ReaderChapterDto
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ReaderContentCoordinatorTest {
    @Test
    fun retriesTheSameReaderRequestAfterFailure() {
        var attempts = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, _ ->
                attempts += 1
                if (attempts == 1) error("offline")
                epubReader(bookId)
            },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")

        assertEquals("Reader could not be opened.", state.error)
        assertFalse(state.isLoading)

        coordinator.retry()

        assertEquals(2, attempts)
        assertNotNull(state.epubReader)
        assertEquals("chapter-2", state.request?.contentId)
        assertEquals(null, state.error)
    }

    @Test
    fun exposesPageFailureAndRetriesWithoutReplacingTheReader() {
        var pageAttempts = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadMangaReader = { bookId, _, _ -> mangaReader(bookId) },
            loadBytes = {
                pageAttempts += 1
                if (pageAttempts == 1) error("offline")
                byteArrayOf(1, 2, 3)
            },
            onStateChange = { state = it },
        )

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")

        assertNotNull(state.mangaReader)
        assertEquals("Manga page could not be loaded.", state.mangaPageErrors[7])
        assertFalse(7 in state.loadingMangaPageIndexes)

        coordinator.loadMangaPage(7)

        assertEquals(2, pageAttempts)
        assertArrayEquals(byteArrayOf(1, 2, 3), state.mangaPageImages[7])
        assertFalse(7 in state.mangaPageErrors)

        coordinator.retryMangaPage(7)

        assertEquals(3, pageAttempts)
        assertArrayEquals(byteArrayOf(1, 2, 3), state.mangaPageImages[7])
    }

    @Test
    fun publishesRealMangaTransferProgressUntilTheImageIsReady() {
        val response = CompletableDeferred<ByteArray>()
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadMangaReader = { bookId, _, _ -> mangaReader(bookId) },
            loadBytesWithProgress = { _, onProgress ->
                onProgress(50, 100)
                response.await()
            },
            onStateChange = { state = it },
        )

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")

        assertEquals(50L, state.mangaPageProgress[7]?.receivedBytes)
        assertEquals(100L, state.mangaPageProgress[7]?.totalBytes)
        assertTrue(7 in state.loadingMangaPageIndexes)

        response.complete(byteArrayOf(1, 2, 3))

        assertArrayEquals(byteArrayOf(1, 2, 3), state.mangaPageImages[7])
        assertFalse(7 in state.mangaPageProgress)
    }

    @Test
    fun reusesPrefetchedAdjacentEpubChapterPayload() {
        var readerLoads = 0
        val chapters = listOf("chapter-1", "chapter-2", "chapter-3")
            .mapIndexed { index, id ->
                ReaderChapterDto(
                    id = id,
                    title = "Chapter ${index + 1}",
                    order = index,
                )
            }
        val coordinator = coordinator(
            loadEpubReader = { bookId, chapterId ->
                readerLoads += 1
                epubReader(bookId).copy(
                    chapters = chapters,
                    selectedChapterId = chapterId ?: "chapter-2",
                    selectedChapterTitle = chapterId ?: "chapter-2",
                )
            },
            onStateChange = {},
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        assertEquals(3, readerLoads)

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-3")
        assertEquals(3, readerLoads)
    }

    @Test
    fun reusesPrefetchedAdjacentMangaPayloadAndPageImage() {
        var readerLoads = 0
        var imageLoads = 0
        var state = ReaderContentUiState()
        val volumes = listOf("volume-1", "volume-2").mapIndexed { index, id ->
            ReaderChapterDto(
                id = id,
                title = "Volume ${index + 1}",
                order = index,
            )
        }
        val coordinator = coordinator(
            loadMangaReader = { bookId, volumeId, _ ->
                readerLoads += 1
                val selected = volumeId ?: "volume-1"
                mangaReader(bookId).copy(
                    pages = listOf(
                        MangaPageDto(
                            height = 1_600,
                            imageUrl = "/$selected/page-0",
                            index = 0,
                            sourcePageIndexes = listOf(0),
                            width = 1_100,
                        ),
                    ),
                    selectedVolumeId = selected,
                    selectedVolumeTitle = selected,
                    volumes = volumes,
                )
            },
            loadBytes = {
                imageLoads += 1
                byteArrayOf(imageLoads.toByte())
            },
            onStateChange = { state = it },
        )

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")
        assertEquals(2, readerLoads)
        assertEquals(2, imageLoads)

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-2")
        assertEquals(2, readerLoads)
        assertEquals(2, imageLoads)
        assertNotNull(state.mangaPageImages[0])
    }

    @Test
    fun restoresTheRevisionMatchedContentAndSavesTerminalProgress() {
        val restored = position(contentProgress = 0.4f, bookProgress = 0.7f)
        var requestedChapterId: String? = null
        var saved: ReaderPosition? = null
        var completionRefreshes = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, chapterId ->
                requestedChapterId = chapterId
                epubReader(bookId)
            },
            loadReadingProgress = { restored },
            saveReadingProgress = {
                saved = it
                it
            },
            onProgressProjectionChanged = { completionRefreshes += 1 },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)

        assertEquals("chapter-2", requestedChapterId)
        assertEquals(restored, state.restoredPosition)

        val completed = position(contentProgress = 1f, bookProgress = 1f)
        coordinator.updateProgress(completed)
        coordinator.flushProgress()

        assertEquals(completed, saved)
        assertEquals(1, completionRefreshes)
    }

    @Test
    fun flushesTheLatestPositionAndRefreshesCatalogProjectionOnClose() {
        var saved: ReaderPosition? = null
        var projectionRefreshes = 0
        val coordinator = coordinator(
            saveReadingProgress = {
                saved = it
                it
            },
            onProgressProjectionChanged = { projectionRefreshes += 1 },
            progressSaveDelayMillis = 60_000,
            onStateChange = {},
        )
        val position = position(contentProgress = 0.5f, bookProgress = 0.75f)

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        coordinator.updateProgress(position)
        coordinator.reset()

        assertEquals(position, saved)
        assertEquals(1, projectionRefreshes)
    }

    @Test
    fun reloadsMangaWithTheSelectedServerOptionsAndSourcePosition() {
        val requestedOptions = mutableListOf<MangaReaderRequestOptions>()
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadMangaReader = { bookId, _, options ->
                requestedOptions += options
                mangaReader(bookId)
            },
            onStateChange = { state = it },
        )
        val position = ReaderPosition(
            bookId = "manga-1",
            contentId = "volume-1",
            contentTitle = "Volume 1",
            contentRevision = "revision-1",
            anchorIndex = 7,
            anchorOffsetPx = 0f,
            contentProgress = 1f,
            bookProgress = 1f,
        )
        val options = MangaReaderRequestOptions(
            pageLayout = MangaResolvedPageLayout.Double,
            readingDirection = MangaReadingDirection.LeftToRight,
            includeCoverInDoublePage = true,
        )

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")
        coordinator.updateMangaOptions(options, position)

        assertEquals(options, requestedOptions.last())
        assertEquals(position, state.restoredPosition)
    }

    @Test
    fun boundsDecodedMangaPagesAroundTheLatestRequest() {
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadMangaReader = { bookId, _, _ ->
                mangaReader(bookId).copy(
                    pages = List(40) { index ->
                        MangaPageDto(
                            height = 1_600,
                            imageUrl = "/page-$index",
                            index = index,
                            sourcePageIndexes = listOf(index),
                            width = 1_100,
                        )
                    },
                )
            },
            loadBytes = { byteArrayOf(1) },
            onStateChange = { state = it },
        )

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")
        repeat(40, coordinator::loadMangaPage)

        assertEquals(24, state.mangaPageImages.size)
        assertTrue(39 in state.mangaPageImages)
        assertFalse(0 in state.mangaPageImages)
    }

    private fun coordinator(
        loadEpubReader: suspend (String, String?) -> EpubReaderDto = { bookId, _ ->
            epubReader(bookId)
        },
        loadMangaReader: suspend (
            String,
            String?,
            MangaReaderRequestOptions,
        ) -> MangaReaderDto = { bookId, _, _ ->
            mangaReader(bookId)
        },
        loadBytes: suspend (String) -> ByteArray = { byteArrayOf(1) },
        loadBytesWithProgress: suspend (
            String,
            suspend (Long, Long?) -> Unit,
        ) -> ByteArray = { path, _ -> loadBytes(path) },
        loadReadingProgress: suspend (String) -> ReaderPosition? = { null },
        saveReadingProgress: suspend (ReaderPosition) -> ReaderPosition = { it },
        onProgressProjectionChanged: suspend () -> Unit = {},
        progressSaveDelayMillis: Long = 0,
        onStateChange: (ReaderContentUiState) -> Unit,
    ) = ReaderContentCoordinator(
        scope = CoroutineScope(Dispatchers.Unconfined),
        loadEpubReader = loadEpubReader,
        loadMangaReader = loadMangaReader,
        loadBytes = loadBytesWithProgress,
        loadReadingProgress = loadReadingProgress,
        saveReadingProgress = saveReadingProgress,
        onProgressProjectionChanged = onProgressProjectionChanged,
        readerFailureMessage = { "Reader could not be opened." },
        mangaPageFailureMessage = { "Manga page could not be loaded." },
        onStateChange = onStateChange,
        progressSaveDelayMillis = progressSaveDelayMillis,
    )

    private fun epubReader(bookId: String) = EpubReaderDto(
        bookId = bookId,
        contentRevision = "revision-1",
        title = "Book",
        author = "Author",
        chapters = emptyList(),
        selectedChapterId = "chapter-2",
        selectedChapterTitle = "Chapter 2",
        chapterParagraphs = listOf("Paragraph"),
    )

    private fun mangaReader(bookId: String) = MangaReaderDto(
        author = "Author",
        bookId = bookId,
        contentRevision = "revision-1",
        pages = listOf(
            MangaPageDto(
                height = 1_600,
                imageUrl = "/page-7",
                index = 7,
                sourcePageIndexes = listOf(7),
                width = 1_100,
            ),
        ),
        selectedVolumeId = "volume-1",
        selectedVolumeTitle = "Volume 1",
        title = "Manga",
        volumes = emptyList(),
    )

    private fun position(
        contentProgress: Float,
        bookProgress: Float,
    ) = ReaderPosition(
        bookId = "book-1",
        contentId = "chapter-2",
        contentTitle = "Chapter 2",
        contentRevision = "revision-1",
        anchorIndex = 4,
        anchorOffsetPx = 12f,
        contentProgress = contentProgress,
        bookProgress = bookProgress,
    )
}
