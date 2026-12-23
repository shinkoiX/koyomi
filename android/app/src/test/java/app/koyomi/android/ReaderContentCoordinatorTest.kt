package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.network.ReaderChapterDto
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderCacheSettings
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.readerCacheSettingsDefaults
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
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
        var state = ReaderContentUiState()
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
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        assertEquals(3, readerLoads)
        assertEquals(
            setOf("chapter-1", "chapter-3"),
            state.preloadedEpubReaders.map { it.selectedChapterId }.toSet(),
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-3")
        assertEquals(3, readerLoads)
        assertEquals("chapter-3", state.epubReader?.selectedChapterId)
        assertFalse(state.isLoading)
    }

    @Test
    fun opensAnExplicitChapterWithoutCheckingReadingProgressFirst() {
        var progressLoads = 0
        val coordinator = coordinator(
            loadReadingProgress = {
                progressLoads += 1
                position(contentProgress = 0.5f, bookProgress = 0.5f)
            },
            onStateChange = {},
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")

        assertEquals(0, progressLoads)
    }

    @Test
    fun retainsTheChapterNavigationTargetUntilTheRendererConsumesIt() {
        var state = ReaderContentUiState()
        val coordinator = coordinator(onStateChange = { state = it })

        coordinator.open(
            bookId = "book-1",
            bookType = CatalogBookType.Epub,
            contentId = "chapter-1",
            epubNavigationTarget = EpubNavigationTarget.End,
        )

        assertEquals(EpubNavigationTarget.End, state.request?.epubNavigationTarget)

        coordinator.consumeEpubNavigationTarget()

        assertEquals(null, state.request?.epubNavigationTarget)
    }

    @Test
    fun reopeningAfterReaderExitRequestsFreshContent() {
        var readerLoads = 0
        val coordinator = coordinator(
            loadEpubReader = { bookId, _ ->
                readerLoads += 1
                epubReader(bookId)
            },
            onStateChange = {},
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        coordinator.reset()
        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")

        assertEquals(2, readerLoads)
    }

    @Test
    fun exposesTargetChapterLoadingUntilItsPayloadIsReady() {
        val targetChapter = CompletableDeferred<EpubReaderDto>()
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, chapterId ->
                if (chapterId == "chapter-3") {
                    targetChapter.await()
                } else {
                    epubReader(bookId)
                }
            },
            loadEpubReaders = { _, _ -> emptyList() },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        coordinator.open("book-1", CatalogBookType.Epub, "chapter-3")

        assertEquals("chapter-3", state.request?.contentId)
        assertEquals("chapter-2", state.epubReader?.selectedChapterId)
        assertTrue(state.isLoading)

        targetChapter.complete(
            epubReader("book-1").copy(
                selectedChapterId = "chapter-3",
                selectedChapterTitle = "Chapter 3",
            ),
        )

        assertEquals("chapter-3", state.epubReader?.selectedChapterId)
        assertFalse(state.isLoading)
    }

    @Test
    fun keepsTargetChapterFailureInsideTheExistingReaderForRetry() {
        var targetAttempts = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, chapterId ->
                if (chapterId == "chapter-3") {
                    targetAttempts += 1
                    if (targetAttempts == 1) error("offline")
                    epubReader(bookId).copy(
                        selectedChapterId = chapterId,
                        selectedChapterTitle = "Chapter 3",
                    )
                } else {
                    epubReader(bookId)
                }
            },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        coordinator.open("book-1", CatalogBookType.Epub, "chapter-3")

        assertEquals("chapter-3", state.request?.contentId)
        assertEquals("chapter-2", state.epubReader?.selectedChapterId)
        assertEquals("Reader could not be opened.", state.error)
        assertFalse(state.isLoading)

        coordinator.retry()

        assertEquals("chapter-3", state.epubReader?.selectedChapterId)
        assertEquals(null, state.error)
    }

    @Test
    fun loadsWebCacheSettingsOnEntryAndRefreshesThemOnlyWhenRequested() {
        val chapters = List(8) { index ->
            ReaderChapterDto(
                id = "chapter-$index",
                title = "Chapter $index",
                order = index,
            )
        }
        val initialSettings = readerCacheSettingsDefaults.copy(
            textCacheLimitMb = -1,
            preloadAheadChapterCount = 2,
            preloadBehindChapterCount = 1,
            imageCacheLimitMb = 0,
            imageWarmAheadChapterCount = 0,
            imageKeepBehindChapterCount = 0,
        )
        var serverSettings = initialSettings
        var settingsLoads = 0
        val batches = mutableListOf<List<String>>()
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, chapterId ->
                val selectedChapterId = chapterId ?: "chapter-3"
                epubReader(bookId).copy(
                    chapters = chapters,
                    selectedChapterId = selectedChapterId,
                    selectedChapterTitle = selectedChapterId,
                )
            },
            loadEpubReaders = { bookId, chapterIds ->
                batches += chapterIds
                chapterIds.map { chapterId ->
                    epubReader(bookId).copy(
                        chapters = chapters,
                        selectedChapterId = chapterId,
                        selectedChapterTitle = chapterId,
                    )
                }
            },
            loadReaderCacheSettings = {
                settingsLoads += 1
                serverSettings
            },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-3")

        assertEquals(serverSettings, state.cacheSettings)
        assertEquals(1, settingsLoads)
        assertEquals(listOf(listOf("chapter-4", "chapter-2", "chapter-5")), batches)

        serverSettings = serverSettings.copy(
            preloadAheadChapterCount = 0,
            preloadBehindChapterCount = 0,
        )
        coordinator.open("book-1", CatalogBookType.Epub, "chapter-4")

        assertEquals(initialSettings, state.cacheSettings)
        assertEquals(1, settingsLoads)

        coordinator.refreshCacheSettings()

        assertEquals(serverSettings, state.cacheSettings)
        assertEquals(2, settingsLoads)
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
        val restored = position(
            contentProgress = 0.4f,
            bookProgress = 0.7f,
            updatedAt = "2026-08-13T08:00:00.000Z",
        )
        var requestedChapterId: String? = null
        var saved: ReaderPosition? = null
        var expectedUpdatedAt: String? = null
        var completionRefreshes = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, chapterId ->
                requestedChapterId = chapterId
                epubReader(bookId)
            },
            loadReadingProgress = { restored },
            saveReadingProgress = { position, expectedVersion ->
                saved = position
                expectedUpdatedAt = expectedVersion
                position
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
        assertEquals(restored.updatedAt, expectedUpdatedAt)
        assertEquals(1, completionRefreshes)
    }

    @Test
    fun offersNewerServerProgressBeforeJumpingWhenTheReaderReturnsToTheForeground() {
        var remote = position(
            contentProgress = 0.4f,
            bookProgress = 0.7f,
            updatedAt = "2026-08-13T08:00:00.000Z",
        )
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadReadingProgress = { remote },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)
        remote = remote.copy(
            anchorIndex = 9,
            contentProgress = 0.8f,
            updatedAt = "2026-08-13T09:00:00.000Z",
        )

        coordinator.refreshProgress()

        assertEquals(4, state.restoredPosition?.anchorIndex)
        assertEquals(remote, state.remoteProgressSuggestion)

        coordinator.acceptRemoteProgress()

        assertEquals(9, state.restoredPosition?.anchorIndex)
        assertEquals(remote.updatedAt, state.positionRestoreToken)
        assertNull(state.remoteProgressSuggestion)
    }

    @Test
    fun doesNotOfferReadElsewhereWhenOpeningFromSnapshotAndRefreshingSameServerProgress() {
        val snapshotPosition = position(
            contentProgress = 0.6f,
            bookProgress = 0.8f,
            updatedAt = null,
        )
        val serverPosition = snapshotPosition.copy(
            anchorOffsetPx = 12.4f,
            contentProgress = 0.601f,
            updatedAt = "2026-08-13T08:00:00.000Z",
        )
        var savedExpectedUpdatedAt: String? = null
        var state = ReaderContentUiState()
        val snapshotRepository = FakeReaderSnapshotRepository(
            snapshot = ReaderDiskSnapshot(
                bookId = "book-1",
                bookType = CatalogBookType.Epub,
                position = snapshotPosition,
                serverUpdatedAt = serverPosition.updatedAt,
                savedAtMillis = 42,
                epubReaders = listOf(epubReader("book-1")),
            ),
        )
        val coordinator = coordinator(
            loadReadingProgress = { serverPosition },
            saveReadingProgress = { position, expectedVersion ->
                savedExpectedUpdatedAt = expectedVersion
                position.copy(updatedAt = "2026-08-13T08:05:00.000Z")
            },
            snapshotServerId = { "server-1" },
            snapshotRepository = snapshotRepository,
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)
        coordinator.refreshProgress()

        assertNull(state.remoteProgressSuggestion)

        coordinator.updateProgress(snapshotPosition.copy(anchorIndex = 5, contentProgress = 0.7f))
        coordinator.flushProgress()

        assertEquals(serverPosition.updatedAt, savedExpectedUpdatedAt)
        assertNull(state.remoteProgressSuggestion)
    }

    @Test
    fun ignoresForegroundProgressRefreshWhileReaderIsStillLoading() {
        val pendingReader = CompletableDeferred<EpubReaderDto>()
        val serverPosition = position(
            contentProgress = 0.4f,
            bookProgress = 0.7f,
            updatedAt = "2026-08-13T08:00:00.000Z",
        )
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { _, _ -> pendingReader.await() },
            loadReadingProgress = { serverPosition },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)
        coordinator.refreshProgress()

        assertNull(state.remoteProgressSuggestion)

        pendingReader.complete(epubReader("book-1"))

        assertNull(state.remoteProgressSuggestion)
        assertEquals(serverPosition, state.restoredPosition)
    }

    @Test
    fun opensPersistedEpubContentBeforeRequestingReaderContent() {
        val restored = position(
            contentProgress = 0.6f,
            bookProgress = 0.8f,
        )
        var readerLoads = 0
        val refreshedReader = CompletableDeferred<EpubReaderDto>()
        var state = ReaderContentUiState()
        val snapshotRepository = FakeReaderSnapshotRepository(
            snapshot = ReaderDiskSnapshot(
                bookId = "book-1",
                bookType = CatalogBookType.Epub,
                position = restored,
                serverUpdatedAt = "2026-08-13T08:00:00.000Z",
                savedAtMillis = 42,
                epubReaders = listOf(epubReader("book-1")),
            ),
        )
        val coordinator = coordinator(
            loadEpubReader = { _, _ ->
                readerLoads += 1
                refreshedReader.await()
            },
            snapshotServerId = { "server-1" },
            snapshotRepository = snapshotRepository,
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)

        assertEquals(1, readerLoads)
        assertEquals(restored, state.restoredPosition)
        assertEquals("42", state.positionRestoreToken)
        refreshedReader.completeExceptionally(IllegalStateException("Offline"))
        assertNull(state.error)
    }

    @Test
    fun refetchesSnapshotsSavedWithoutTheBookStylesheet() {
        var readerLoads = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, _ ->
                readerLoads += 1
                epubReader(bookId)
            },
            snapshotServerId = { "server-1" },
            snapshotRepository = FakeReaderSnapshotRepository(
                snapshot = legacyEpubSnapshot(),
            ),
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)

        assertEquals(1, readerLoads)
        assertNotNull(state.epubReader?.bookStylesheet)
    }

    @Test
    fun opensSnapshotsSavedWithoutTheBookStylesheetWhenOffline() {
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { _, _ -> error("Server unreachable") },
            snapshotServerId = { "server-1" },
            snapshotRepository = FakeReaderSnapshotRepository(
                snapshot = legacyEpubSnapshot(),
            ),
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, null)

        assertNull(state.error)
        assertEquals("chapter-2", state.epubReader?.selectedChapterId)
        assertNull(state.epubReader?.bookStylesheet)
    }

    private fun legacyEpubSnapshot() = ReaderDiskSnapshot(
        bookId = "book-1",
        bookType = CatalogBookType.Epub,
        position = position(contentProgress = 0.6f, bookProgress = 0.8f),
        serverUpdatedAt = "2026-08-13T08:00:00.000Z",
        savedAtMillis = 42,
        epubReaders = listOf(epubReader("book-1").copy(bookStylesheet = null)),
    )

    @Test
    fun flushesTheLatestPositionAndRefreshesCatalogProjectionOnClose() {
        var saved: ReaderPosition? = null
        var projectionRefreshes = 0
        val coordinator = coordinator(
            saveReadingProgress = { position, _ ->
                saved = position
                position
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
    fun showsTheMangaSnapshotThenSavesAgainstTheRescannedRevision() {
        val old = mangaReader("manga-1")
        val oldPosition = position(0.3f, 0.2f).copy(
            bookId = old.bookId,
            contentId = old.selectedVolumeId,
            anchorIndex = 7,
        )
        val freshReader = CompletableDeferred<MangaReaderDto>()
        val saved = mutableListOf<ReaderPosition>()
        var remote: ReaderPosition? = null
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadMangaReader = { _, _, _ -> freshReader.await() },
            loadReadingProgress = { remote },
            saveReadingProgress = { position, _ -> position.also(saved::add) },
            snapshotServerId = { "server-1" },
            snapshotRepository = FakeReaderSnapshotRepository(
                ReaderDiskSnapshot(
                    bookId = old.bookId,
                    bookType = CatalogBookType.Manga,
                    position = oldPosition,
                    serverUpdatedAt = "previous",
                    savedAtMillis = 42,
                    mangaReader = old,
                    mangaImages = mapOf(7 to byteArrayOf(9)),
                    mangaImageIndexes = setOf(7),
                ),
            ),
            onStateChange = { state = it },
        )

        coordinator.open(old.bookId, CatalogBookType.Manga, null)
        assertEquals(oldPosition, state.restoredPosition)
        assertArrayEquals(byteArrayOf(9), state.mangaPageImages[7])

        val updated = oldPosition.copy(contentRevision = "revision-2", bookProgress = 0.1f)
        remote = updated
        freshReader.complete(old.copy(contentRevision = updated.contentRevision))
        assertEquals(updated, state.restoredPosition)
        assertEquals(updated.contentRevision, state.mangaReader?.contentRevision)
        val next = updated.copy(anchorIndex = 8)
        coordinator.updateProgress(next)
        assertEquals(listOf(next), saved)
    }

    @Test
    fun doesNotFetchThePreviousArtworkUnderNewLayoutOptions() {
        val nextReader = CompletableDeferred<MangaReaderDto>()
        val requests = mutableListOf<String>()
        val coordinator = coordinator(
            loadMangaReader = { bookId, _, options ->
                val reader = mangaReader(bookId)
                val page = reader.pages.single()
                if (options.pageLayout == MangaResolvedPageLayout.Double) nextReader.await()
                else reader.copy(pages = listOf(page, page.copy(index = 8, imageUrl = "/single-8")))
            },
            loadBytes = { path ->
                requests.add(path)
                byteArrayOf(1)
            },
            onStateChange = {},
        )
        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")
        coordinator.updateMangaOptions(
            DefaultMangaReaderRequestOptions.copy(pageLayout = MangaResolvedPageLayout.Double),
            null,
        )
        coordinator.loadMangaPage(8)
        nextReader.complete(mangaReader("manga-1"))

        assertFalse("/single-8" in requests)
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
        coordinator.updateMangaCacheWindow(setOf(39))
        repeat(40, coordinator::loadMangaPage)

        assertEquals(3, state.mangaPageImages.size)
        assertTrue(39 in state.mangaPageImages)
        assertFalse(0 in state.mangaPageImages)
    }

    private fun coordinator(
        loadEpubReader: suspend (String, String?) -> EpubReaderDto = { bookId, _ ->
            epubReader(bookId)
        },
        loadEpubReaders: suspend (String, List<String>) -> List<EpubReaderDto> =
            { bookId, chapterIds ->
                chapterIds.map { chapterId -> loadEpubReader(bookId, chapterId) }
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
        loadReaderCacheSettings: suspend () -> ReaderCacheSettings = {
            readerCacheSettingsDefaults
        },
        saveReadingProgress: suspend (ReaderPosition, String?) -> ReaderPosition =
            { position, _ -> position },
        onProgressProjectionChanged: suspend () -> Unit = {},
        snapshotServerId: () -> String? = { null },
        snapshotRepository: ReaderSnapshotRepository = NoOpReaderSnapshotRepository,
        progressSaveDelayMillis: Long = 0,
        onStateChange: (ReaderContentUiState) -> Unit,
    ) = ReaderContentCoordinator(
        scope = CoroutineScope(Dispatchers.Unconfined),
        loadEpubReader = loadEpubReader,
        loadEpubReaders = loadEpubReaders,
        loadMangaReader = loadMangaReader,
        loadReaderCacheSettings = loadReaderCacheSettings,
        loadBytes = loadBytesWithProgress,
        loadReadingProgress = loadReadingProgress,
        saveReadingProgress = saveReadingProgress,
        snapshotServerId = snapshotServerId,
        snapshotRepository = snapshotRepository,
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
        bookStylesheet = ".reader-content .reader-epub-block { display: block; }",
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
        updatedAt: String? = null,
    ) = ReaderPosition(
        bookId = "book-1",
        contentId = "chapter-2",
        contentTitle = "Chapter 2",
        contentRevision = "revision-1",
        anchorIndex = 4,
        anchorOffsetPx = 12f,
        contentProgress = contentProgress,
        bookProgress = bookProgress,
        updatedAt = updatedAt,
    )
}

private class FakeReaderSnapshotRepository(
    private val snapshot: ReaderDiskSnapshot?,
) : ReaderSnapshotRepository {
    override suspend fun prepare(serverId: String, bookId: String, bookType: CatalogBookType) = Unit

    override suspend fun read(serverId: String, bookId: String): ReaderDiskSnapshot? = snapshot

    override suspend fun savePosition(
        serverId: String,
        bookType: CatalogBookType,
        position: ReaderPosition,
        serverUpdatedAt: String?,
    ) = Unit

    override suspend fun saveEpubContent(
        serverId: String,
        readers: List<EpubReaderDto>,
        resources: Map<String, ByteArray>,
        retainedResourcePaths: Set<String>,
    ) = Unit

    override suspend fun saveMangaContent(
        serverId: String,
        reader: MangaReaderDto,
        options: MangaReaderRequestOptions,
        images: Map<Int, ByteArray>,
        retainedPageIndexes: Set<Int>,
    ) = Unit

    override suspend fun loadMangaPage(
        serverId: String,
        bookId: String,
        contentRevision: String,
        volumeId: String,
        options: MangaReaderRequestOptions,
        pageIndex: Int,
    ): ByteArray? = null

    override suspend fun loadEpubResource(
        serverId: String,
        bookId: String,
        contentRevision: String,
        path: String,
    ): ByteArray? = null

    override suspend fun clear() = Unit
}
