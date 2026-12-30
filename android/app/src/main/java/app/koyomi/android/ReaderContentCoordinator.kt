package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.catalog.CatalogEntry
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.MangaPageLoadProgress
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.ReaderCacheSettings
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.readerCacheSettingsDefaults
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit

internal class ReaderContentCoordinator(
    private val scope: CoroutineScope,
    private val loadEpubReader: suspend (bookId: String, chapterId: String?) -> EpubReaderDto,
    private val loadEpubReaders: suspend (
        bookId: String,
        chapterIds: List<String>,
    ) -> List<EpubReaderDto> = { bookId, chapterIds ->
        chapterIds.map { chapterId -> loadEpubReader(bookId, chapterId) }
    },
    private val loadMangaReader: suspend (
        bookId: String,
        volumeId: String?,
        options: MangaReaderRequestOptions,
    ) -> MangaReaderDto,
    private val loadReaderCacheSettings: suspend () -> ReaderCacheSettings = {
        readerCacheSettingsDefaults
    },
    private val loadBytes: suspend (
        pathOrUrl: String,
        onProgress: suspend (Long, Long?) -> Unit,
    ) -> ByteArray,
    private val loadReadingProgress: suspend (bookId: String) -> ReaderPosition?,
    private val saveReadingProgress: suspend (ReaderPosition, String?) -> ReaderPosition,
    private val snapshotServerId: () -> String? = { null },
    private val snapshotRepository: ReaderSnapshotRepository = NoOpReaderSnapshotRepository,
    private val onProgressProjectionChanged: suspend () -> Unit,
    private val readerFailureMessage: () -> String,
    private val mangaPageFailureMessage: () -> String,
    private val onStateChange: (ReaderContentUiState) -> Unit,
    private val progressSaveDelayMillis: Long = 800,
    private val mangaPagePartComposer: MangaPagePartComposer = AndroidMangaPagePartComposer,
) {
    private var state = ReaderContentUiState()
    private var pendingEntry: CatalogEntry? = null
    private var entrySequence = 0L
    private var readerJob: Job? = null
    private var prewarmJob: Job? = null
    private var prewarmKey: Triple<String, CatalogBookType, MangaReaderRequestOptions>? = null
    private val mangaPageJobs = mutableMapOf<Int, Job>()
    private var activeMangaPageIndexes = emptySet<Int>()
    private var diskMangaPageIndexes = emptySet<Int>()
    private val mangaImageLoadSemaphore = Semaphore(MangaImageLoadConcurrency)
    private val localSnapshots = ReaderLocalSnapshotController(
        scope = scope,
        serverId = snapshotServerId,
        repository = snapshotRepository,
    )
    private val progressSync = ReaderProgressSyncController(
        scope = scope,
        loadReadingProgress = loadReadingProgress,
        saveReadingProgress = saveReadingProgress,
        scheduleLocalPosition = { position, updatedAt ->
            state.request?.let { request ->
                localSnapshots.schedulePosition(request, position, updatedAt)
            }
        },
        persistLocalPosition = { position, updatedAt ->
            state.request?.let { request ->
                localSnapshots.persistPosition(request, position, updatedAt)
            }
        },
        currentSuggestion = { state.remoteProgressSuggestion },
        showSuggestion = { suggestion ->
            publish(state.copy(remoteProgressSuggestion = suggestion))
        },
        onSavedPosition = { position ->
            val isCurrentReader = position.matchesCurrentReader()
            if (isCurrentReader) publish(state.withSavedPosition(position))
            isCurrentReader
        },
        onProgressProjectionChanged = onProgressProjectionChanged,
        saveDelayMillis = progressSaveDelayMillis,
    )
    private val mangaPageByteLoader = MangaPageByteLoader(
        scope = scope,
        loadBytes = ::loadMangaBytes,
        composer = mangaPagePartComposer,
    )
    private val readerPayloadCache = ReaderPayloadCache(
        scope = scope,
        loadEpubReader = loadEpubReader,
        loadEpubReaders = loadEpubReaders,
        loadMangaReader = loadMangaReader,
        loadBytes = ::loadMangaBytes,
        loadMangaPageBytes = { page, onProgress ->
            mangaPageByteLoader.loadPageBytes(page, onProgress)
        },
        onEpubCacheChanged = {
            publishAdjacentEpubReaders()
            persistEpubSnapshot()
        },
    )

    fun prewarm(
        bookId: String,
        bookType: CatalogBookType,
        mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
    ) {
        if (state.request != null) return
        val nextKey = Triple(bookId, bookType, mangaOptions)
        if (prewarmKey == nextKey && prewarmJob?.isActive == true) return
        prewarmJob?.cancel()
        prewarmKey = nextKey
        prewarmJob = scope.launch {
            runCatching {
                when (bookType) {
                    CatalogBookType.Manga -> {
                        if (readerPayloadCache.takeCachedManga(bookId, null, mangaOptions) == null) {
                            val cached = readerPayloadCache.loadManga(bookId, null, mangaOptions)
                            val prewarmRequest = ReaderContentRequest(
                                bookId = bookId,
                                bookType = bookType,
                                contentId = null,
                                mangaOptions = mangaOptions,
                            )
                            readerPayloadCache.loadedManga(prewarmRequest, cached.reader, cached.images)
                        }
                    }
                    CatalogBookType.Epub -> {
                        val progress = runCatching { loadReadingProgress(bookId) }.getOrNull()
                        val targetChapterId = progress?.contentId
                        if (readerPayloadCache.takeCachedEpub(bookId, targetChapterId) == null) {
                            val reader = readerPayloadCache.loadEpub(bookId, targetChapterId)
                            readerPayloadCache.loadedEpub(reader)
                        }
                    }
                }
            }
        }
    }

    fun open(
        bookId: String,
        bookType: CatalogBookType,
        contentId: String?,
        epubNavigationTarget: EpubNavigationTarget? = null,
        mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
        restorePosition: ReaderPosition? = null,
        entry: CatalogEntry? = null,
        prepared: PreparedBook? = null,
        progressVersion: String? = null,
    ) {
        flushProgress()
        pendingEntry = entry
        val currentRequest = state.request
        if (currentRequest?.bookId != bookId) {
            localSnapshots.cancelPendingPositionSave()
            progressSync.switchBook(
                bookId = bookId,
                explicitContentTarget = contentId != null || epubNavigationTarget != null,
            )
        }
        val shouldRefreshCacheSettings =
            currentRequest == null || currentRequest.bookId != bookId
        val request = ReaderContentRequest(
            bookId = bookId,
            bookType = bookType,
            contentId = contentId,
            epubNavigationTarget = epubNavigationTarget,
            mangaOptions = mangaOptions,
            entry = entry,
        )
        readerPayloadCache.prepareForOpen(
            currentRequest = state.request,
            currentReader = activeMangaReader,
            currentImages = state.mangaPageImages,
            nextRequest = request,
        )
        val keepMatchingPrewarm =
            prewarmKey == Triple(bookId, bookType, mangaOptions) && prewarmJob?.isActive == true
        cancelContentRequests(keepPrewarm = keepMatchingPrewarm)
        activeMangaPageIndexes = emptySet()
        if (prepared != null) {
            progressSync.restoreBaseline(restorePosition, progressVersion)
            publish(ReaderContentUiState(request = request, cacheSettings = state.cacheSettings, isLoading = true))
            readerJob = scope.launch {
                localSnapshots.open(request)
                if (state.request != request) return@launch
                when (prepared) {
                    is PreparedBook.Epub -> publishCachedEpub(request, prepared.reader, restorePosition)
                    is PreparedBook.Manga -> publishCachedManga(
                        request, CachedMangaVolume(prepared.reader, emptyMap()), restorePosition,
                    )
                }
                persistLatestLocalPosition()
                loadCacheSettings(request)
            }
            return
        }
        when (bookType) {
            CatalogBookType.Epub -> {
                readerPayloadCache.takeCachedEpub(bookId, contentId)
                    ?.takeIf { reader ->
                        reader.bookStylesheet != null &&
                            (restorePosition == null ||
                                reader.contentRevision == restorePosition.contentRevision)
                    }
                    ?.let { reader ->
                    progressSync.restoreBaseline(
                        restorePosition,
                        restorePosition?.updatedAt ?: progressSync.serverUpdatedAt,
                    )
                    publishCachedEpub(request, reader, restorePosition)
                    return
                }
            }
            CatalogBookType.Manga -> {
                readerPayloadCache.takeCachedManga(bookId, contentId, mangaOptions)
                    ?.takeIf { cached ->
                        restorePosition == null ||
                            cached.reader.contentRevision == restorePosition.contentRevision
                    }
                    ?.let { cached ->
                        diskMangaPageIndexes = cached.images.keys
                        progressSync.restoreBaseline(
                        restorePosition,
                        restorePosition?.updatedAt ?: progressSync.serverUpdatedAt,
                        )
                        publishCachedManga(request, cached, restorePosition)
                        return
                    }
            }
        }
        val keepCurrentReaderVisible =
            currentRequest?.bookId == bookId &&
                currentRequest.bookType == bookType &&
                when (bookType) {
                    CatalogBookType.Epub -> state.epubReader != null
                    CatalogBookType.Manga -> state.mangaReader != null
                }
        publish(
            if (keepCurrentReaderVisible) {
                state.copy(
                    request = request,
                    isLoading = true,
                    error = null,
                )
            } else {
                ReaderContentUiState(
                    request = request,
                    cacheSettings = state.cacheSettings,
                    isLoading = true,
                )
            },
        )
        readerJob = scope.launch {
            if (shouldRefreshCacheSettings) {
                scope.launch { loadCacheSettings(request) }
            }
            when (bookType) {
                CatalogBookType.Epub -> loadEpub(request, restorePosition)
                CatalogBookType.Manga -> loadManga(request, restorePosition)
            }
        }
    }

    fun retry() {
        val request = state.request ?: return
        open(
            bookId = request.bookId,
            bookType = request.bookType,
            contentId = request.contentId,
            epubNavigationTarget = request.epubNavigationTarget,
            mangaOptions = request.mangaOptions,
            restorePosition = state.restoredPosition,
            entry = request.entry,
        )
    }

    fun updateMangaOptions(
        options: MangaReaderRequestOptions,
        position: ReaderPosition?,
    ) {
        val request = state.request ?: return
        val reader = state.mangaReader ?: return
        if (request.bookType != CatalogBookType.Manga || request.mangaOptions == options) return
        open(
            bookId = request.bookId,
            bookType = CatalogBookType.Manga,
            contentId = reader.selectedVolumeId,
            epubNavigationTarget = null,
            mangaOptions = options,
            restorePosition = position,
        )
    }

    // While a layout is loading the old artwork remains visible but belongs to the old request.
    private val activeMangaReader: MangaReaderDto?
        get() = state.mangaReader?.takeUnless { state.isLoading || state.error != null }

    fun loadMangaPage(index: Int) {
        val reader = activeMangaReader ?: return
        if (index in state.mangaPageImages || index in state.loadingMangaPageIndexes) return
        val page = reader.pages.firstOrNull { it.index == index } ?: return
        val request = state.request ?: return
        val revision = reader.contentRevision

        publish(
            state.copy(
                loadingMangaPageIndexes = state.loadingMangaPageIndexes + index,
                mangaPageProgress = state.mangaPageProgress + (
                    index to MangaPageLoadProgress(0, null, 0)
                ),
                mangaPageErrors = state.mangaPageErrors - index,
            ),
        )
        val job = scope.launch {
            val startedAtNanos = System.nanoTime()
            runCatching {
                localSnapshots.loadMangaPage(request, reader, index)
                    ?: mangaPageByteLoader.loadPageBytes(page) { receivedBytes, totalBytes ->
                        if (isCurrentMangaRequest(request, revision)) {
                            val elapsedSeconds =
                                ((System.nanoTime() - startedAtNanos) / 1_000_000_000.0)
                                    .coerceAtLeast(0.001)
                            publish(
                                state.copy(
                                    mangaPageProgress = state.mangaPageProgress + (
                                        index to MangaPageLoadProgress(
                                            receivedBytes = receivedBytes,
                                            totalBytes = totalBytes,
                                            bytesPerSecond =
                                                (receivedBytes / elapsedSeconds).toLong(),
                                        )
                                    ),
                                ),
                            )
                        }
                    }
            }
                .onSuccess { bytes ->
                    if (isCurrentMangaRequest(request, revision)) {
                        diskMangaPageIndexes = diskMangaPageIndexes + index
                        val nextImages = (state.mangaPageImages + (index to bytes))
                            .trimmedMangaPages(
                                activePageIndexes = activeMangaPageIndexes.ifEmpty {
                                    setOf(index)
                                },
                                settings = state.cacheSettings,
                            )
                        publish(
                            state.copy(
                                mangaPageImages = nextImages,
                                loadingMangaPageIndexes = state.loadingMangaPageIndexes - index,
                                mangaPageProgress = state.mangaPageProgress - index,
                                mangaPageErrors = state.mangaPageErrors - index,
                            ),
                        )
                        persistMangaSnapshot()
                    }
                }
                .onFailure { error ->
                    if (error is CancellationException) return@onFailure
                    if (isCurrentMangaRequest(request, revision)) {
                        publish(
                            state.copy(
                                loadingMangaPageIndexes = state.loadingMangaPageIndexes - index,
                                mangaPageProgress = state.mangaPageProgress - index,
                                mangaPageErrors = state.mangaPageErrors + (
                                    index to error.userMessage(mangaPageFailureMessage())
                                ),
                            ),
                        )
                    }
                }
        }
        mangaPageJobs[index] = job
        job.invokeOnCompletion {
            mangaPageJobs.remove(index, job)
        }
    }

    fun retryMangaPage(index: Int) {
        mangaPageJobs.remove(index)?.cancel()
        publish(
            state.copy(
                mangaPageImages = state.mangaPageImages - index,
                loadingMangaPageIndexes = state.loadingMangaPageIndexes - index,
                mangaPageProgress = state.mangaPageProgress - index,
                mangaPageErrors = state.mangaPageErrors - index,
            ),
        )
        loadMangaPage(index)
    }

    fun updateMangaCacheWindow(pageIndexes: Set<Int>) {
        activeMangaPageIndexes = pageIndexes
        val cancelledPageIndexes = mangaPageJobs.keys.filterNot { pageIndex ->
            pageIndex.isRetainedMangaPage(pageIndexes, state.cacheSettings)
        }.toSet()
        cancelledPageIndexes.forEach { pageIndex ->
            mangaPageJobs.remove(pageIndex)?.cancel()
        }
        val trimmedImages = state.mangaPageImages.trimmedMangaPages(
            activePageIndexes = pageIndexes,
            settings = state.cacheSettings,
        )
        if (
            trimmedImages.keys != state.mangaPageImages.keys ||
            cancelledPageIndexes.isNotEmpty()
        ) {
            publish(
                state.copy(
                    mangaPageImages = trimmedImages,
                    loadingMangaPageIndexes =
                        state.loadingMangaPageIndexes - cancelledPageIndexes,
                    mangaPageProgress = state.mangaPageProgress - cancelledPageIndexes,
                ),
            )
            persistMangaSnapshot()
        }
    }

    fun refreshCacheSettings() {
        val request = state.request ?: return
        scope.launch {
            loadCacheSettings(request)
            if (state.request != request) return@launch
            state.epubReader?.let(readerPayloadCache::loadedEpub)
            activeMangaReader?.let { reader ->
                readerPayloadCache.loadedManga(
                    request = request,
                    reader = reader,
                    images = state.mangaPageImages,
                )
            }
        }
    }

    fun refreshProgress() {
        val request = state.request ?: return
        val currentRevision = state.epubReader?.contentRevision
            ?: state.mangaReader?.contentRevision
            ?: return
        progressSync.refresh(request.bookId, currentRevision, state.restoredPosition)
    }

    fun acceptRemoteProgress() {
        val request = state.request ?: return
        val remote = progressSync.acceptSuggestion() ?: return

        val currentRevision = state.epubReader?.contentRevision
            ?: state.mangaReader?.contentRevision
        val currentContentId = state.epubReader?.selectedChapterId
            ?: state.mangaReader?.selectedVolumeId
        if (remote.contentRevision != currentRevision || remote.contentId != currentContentId) {
            open(
                bookId = request.bookId,
                bookType = request.bookType,
                contentId = remote.contentId,
                epubNavigationTarget = null,
                mangaOptions = request.mangaOptions,
                restorePosition = remote,
            )
        } else {
            publish(
                state.copy(
                    restoredPosition = remote,
                    positionRestoreToken = remote.updatedAt,
                ),
            )
        }
    }

    fun keepLocalProgress() {
        progressSync.keepLocalPosition(state.restoredPosition)
    }

    suspend fun loadEpubResource(path: String): ByteArray {
        val request = state.request
        val reader = state.epubReader
        if (request != null && reader != null) {
            localSnapshots.loadEpubResource(request, reader.contentRevision, path)
                ?.let { return it }
        }
        return readerPayloadCache.loadEpubResource(path).also {
            persistEpubSnapshot()
        }
    }

    fun consumeEpubNavigationTarget() {
        val request = state.request ?: return
        if (request.epubNavigationTarget == null) return
        publish(state.copy(request = request.copy(epubNavigationTarget = null)))
    }

    fun updateProgress(position: ReaderPosition) {
        if (!position.matchesCurrentReader()) return
        progressSync.update(position)
    }

    suspend fun finishBook(position: ReaderPosition): Boolean =
        position.matchesCurrentReader() && progressSync.finishBook(position) && position.matchesCurrentReader()

    fun flushProgress() {
        progressSync.flush()
    }

    fun reset() {
        flushProgress()
        cancelContentRequests()
        readerPayloadCache.clear()
        activeMangaPageIndexes = emptySet()
        diskMangaPageIndexes = emptySet()
        progressSync.cancelRefresh()
        publish(ReaderContentUiState(cacheSettings = state.cacheSettings))
    }

    private suspend fun loadEpub(
        request: ReaderContentRequest,
        restorePosition: ReaderPosition?,
    ) {
        val snapshot = loadDiskSnapshot(request)
        if (state.request != request) return
        val progress = loadRestorableProgress(request, restorePosition, snapshot)
        if (state.request != request) return
        val snapshotReaderTarget = request.contentId ?: progress?.contentId
            ?: snapshot?.epubReaders?.firstOrNull()?.selectedChapterId
        val snapshotReader = snapshot
            ?.takeIf { it.bookType == CatalogBookType.Epub }
            ?.epubReaders
            .orEmpty()
            .firstOrNull { reader ->
                reader.selectedChapterId == snapshotReaderTarget &&
                    (progress == null || reader.contentRevision == progress.contentRevision)
            }
        if (snapshot != null && snapshotReader != null) {
            readerPayloadCache.restoreEpub(snapshot.epubReaders)
            progressSync.restoreBaseline(progress, snapshot.serverUpdatedAt)
            publishCachedEpub(
                request = request,
                reader = snapshotReader,
                restorePosition = progress,
                restoreToken = snapshot.savedAtMillis.toString(),
            )
            refreshProgress()
        }
        runCatching {
            awaitMatchingPrewarm(request)
            val chapterId = request.contentId ?: progress?.contentId
            if (snapshotReader != null) loadEpubReader(request.bookId, chapterId)
            else readerPayloadCache.loadEpub(request.bookId, chapterId)
        }
            .onSuccess { reader ->
                if (state.request == request) {
                    val restoredPosition = (progressSync.latestPosition ?: progress)?.takeIf {
                        it.contentRevision == reader.contentRevision &&
                            it.contentId == reader.selectedChapterId
                    }
                    progressSync.restoreBaseline(
                        restoredPosition,
                        progress?.updatedAt ?: snapshot?.serverUpdatedAt ?: progressSync.serverUpdatedAt,
                    )
                    publish(
                        state.copy(
                            epubReader = reader,
                            restoredPosition = restoredPosition,
                            positionRestoreToken = restoredPosition?.updatedAt
                                ?: snapshot?.takeIf { snapshotReader != null }?.savedAtMillis?.toString(),
                            remoteProgressSuggestion = if (snapshotReader != null) {
                                state.remoteProgressSuggestion
                            } else {
                                null
                            },
                            isLoading = false,
                            error = null,
                        ),
                    )
                    readerPayloadCache.loadedEpub(reader)
                    publishAdjacentEpubReaders()
                    persistEpubSnapshot()
                    persistLatestLocalPosition()
                }
            }
            .onFailure { error ->
                if (snapshotReader == null) {
                    publishReaderFailure(request, error)
                }
            }
    }

    private fun publishCachedEpub(
        request: ReaderContentRequest,
        reader: EpubReaderDto,
        restorePosition: ReaderPosition?,
        restoreToken: String? = restorePosition?.updatedAt,
    ) {
        val restoredPosition = restorePosition?.takeIf {
            it.contentRevision == reader.contentRevision &&
                it.contentId == reader.selectedChapterId
        }
        publish(
            state.copy(
                request = request,
                epubReader = reader,
                preloadedEpubReaders = readerPayloadCache.adjacentEpubReaders(reader),
                mangaReader = null,
                mangaPageImages = emptyMap(),
                loadingMangaPageIndexes = emptySet(),
                mangaPageProgress = emptyMap(),
                mangaPageErrors = emptyMap(),
                restoredPosition = restoredPosition,
                positionRestoreToken = restoreToken,
                remoteProgressSuggestion = null,
                isLoading = false,
                error = null,
            ),
        )
        readerPayloadCache.loadedEpub(reader)
        publishAdjacentEpubReaders()
        persistEpubSnapshot()
    }

    private fun publishCachedManga(
        request: ReaderContentRequest,
        cached: CachedMangaVolume,
        restorePosition: ReaderPosition?,
        restoreToken: String? = restorePosition?.updatedAt,
    ) {
        val reader = cached.reader
        val restoredPosition = restorePosition?.takeIf {
            it.contentRevision == reader.contentRevision &&
                it.contentId == reader.selectedVolumeId
        }
        publish(
            state.copy(
                request = request,
                epubReader = null,
                preloadedEpubReaders = emptyList(),
                mangaReader = reader,
                mangaPageImages = cached.images,
                loadingMangaPageIndexes = emptySet(),
                mangaPageProgress = emptyMap(),
                mangaPageErrors = emptyMap(),
                restoredPosition = restoredPosition,
                positionRestoreToken = restoreToken,
                remoteProgressSuggestion = null,
                isLoading = false,
                error = null,
            ),
        )
        reader.pages.firstOrNull { page ->
            restoredPosition?.anchorIndex?.let { it in page.sourcePageIndexes } == true
        }?.let { page -> loadMangaPage(page.index) }
            ?: reader.pages.firstOrNull()?.let { page -> loadMangaPage(page.index) }
        readerPayloadCache.loadedManga(request, reader, cached.images)
        persistMangaSnapshot()
    }

    private fun publishAdjacentEpubReaders() {
        val reader = state.epubReader ?: return
        val adjacentReaders = readerPayloadCache.adjacentEpubReaders(reader)
        if (state.preloadedEpubReaders == adjacentReaders) return
        publish(state.copy(preloadedEpubReaders = adjacentReaders))
    }

    private suspend fun loadManga(
        request: ReaderContentRequest,
        restorePosition: ReaderPosition?,
    ) {
        diskMangaPageIndexes = emptySet()
        val snapshot = loadDiskSnapshot(request)
        if (state.request != request) return
        val canLoadColdMangaInParallel =
            snapshot == null &&
                restorePosition == null &&
                request.contentId == null &&
                request.entry == null

        val progress: ReaderPosition?
        val preloadedColdManga: Result<CachedMangaVolume>?
        if (canLoadColdMangaInParallel) {
            val (loadedProgress, loadedMangaResult) = coroutineScope {
                val progressDeferred = async {
                    val result = runCatching { loadReadingProgress(request.bookId) }
                        .onFailure { if (it is CancellationException) throw it }
                    if (result.isSuccess) {
                        progressSync.recordLoadedServerProgress(result.getOrNull())
                    }
                    result.getOrNull()
                }
                val mangaDeferred = async {
                    runCatching {
                        awaitMatchingPrewarm(request)
                        readerPayloadCache.loadManga(request.bookId, null, request.mangaOptions)
                    }.onFailure { if (it is CancellationException) throw it }
                }
                progressDeferred.await() to mangaDeferred.await()
            }
            progress = loadedProgress
            preloadedColdManga = loadedMangaResult
        } else {
            progress = loadRestorableProgress(request, restorePosition, snapshot)
            preloadedColdManga = null
        }
        if (state.request != request) return

        val snapshotReaderTarget = request.contentId ?: progress?.contentId
            ?: snapshot?.mangaReader?.selectedVolumeId
        val snapshotReader = snapshot
            ?.takeIf {
                it.bookType == CatalogBookType.Manga &&
                    it.mangaOptions == request.mangaOptions
            }
            ?.mangaReader
            ?.takeIf { reader ->
                reader.selectedVolumeId == snapshotReaderTarget &&
                    (progress == null || reader.contentRevision == progress.contentRevision)
            }
        if (snapshotReader != null) {
            diskMangaPageIndexes = snapshot.mangaImageIndexes
            progressSync.restoreBaseline(progress, snapshot.serverUpdatedAt)
            publishCachedManga(
                request = request,
                cached = CachedMangaVolume(snapshotReader, snapshot.mangaImages),
                restorePosition = progress,
                restoreToken = snapshot.savedAtMillis.toString(),
            )
        }

        val cached = (
            if (preloadedColdManga != null) {
                preloadedColdManga.mapCatching { candidate ->
                    val targetVolumeId = progress?.contentId
                    if (targetVolumeId != null && candidate.reader.selectedVolumeId != targetVolumeId) {
                        readerPayloadCache.loadManga(request.bookId, targetVolumeId, request.mangaOptions)
                    } else {
                        candidate
                    }
                }
            } else {
                runCatching {
                    if (snapshotReader != null) {
                        CachedMangaVolume(
                            reader = loadMangaReader(
                                request.bookId,
                                snapshotReader.selectedVolumeId,
                                request.mangaOptions,
                            ),
                            images = emptyMap(),
                        )
                    } else {
                        readerPayloadCache.loadManga(
                            request.bookId,
                            request.contentId ?: progress?.contentId,
                            request.mangaOptions,
                        )
                    }
                }
            }
            ).getOrElse { error ->
                if (snapshotReader == null) publishReaderFailure(request, error)
                return
            }
        if (state.request != request) return
        val reader = cached.reader
        if (snapshotReader != null && reader.contentRevision == snapshotReader.contentRevision) {
            // Refresh signed URLs and volume metadata without resetting a reader already on screen.
            publish(state.copy(mangaReader = reader))
            persistMangaSnapshot()
            refreshProgress()
            return
        }

        val revisionChanged = (snapshotReader?.contentRevision ?: progress?.contentRevision)
            ?.let { it != reader.contentRevision } == true
        val baseline = if (revisionChanged) {
            readerPayloadCache.clear()
            val remote = runCatching { loadReadingProgress(request.bookId) }.getOrNull()
            if (state.request != request) return
            progressSync.recordLoadedServerProgress(remote)
            remote
        } else {
            progress
        }
        val restored = baseline?.takeIf {
            it.contentRevision == reader.contentRevision && it.contentId == reader.selectedVolumeId
        }
        diskMangaPageIndexes = cached.images.keys
        progressSync.restoreBaseline(
            restored,
            if (revisionChanged) baseline?.updatedAt else progress?.updatedAt ?: snapshot?.serverUpdatedAt,
        )
        publishCachedManga(request, cached, restored)
        persistLatestLocalPosition()
    }

    private suspend fun loadRestorableProgress(
        request: ReaderContentRequest,
        restorePosition: ReaderPosition?,
        snapshot: ReaderDiskSnapshot?,
    ): ReaderPosition? = if (request.entry != null) null else restorePosition
        ?.takeIf {
            request.epubNavigationTarget == null &&
                it.bookId == request.bookId &&
                (request.contentId == null || it.contentId == request.contentId)
        }
        ?: snapshot?.position?.takeIf {
            request.epubNavigationTarget == null &&
                it.bookId == request.bookId &&
                (request.contentId == null || it.contentId == request.contentId)
        }
        ?: if (request.contentId != null) {
            null
        } else {
            val result = runCatching { loadReadingProgress(request.bookId) }
                .onFailure { if (it is CancellationException) throw it }
            if (result.isSuccess) {
                progressSync.recordLoadedServerProgress(result.getOrNull())
            }
            result.getOrNull()?.takeIf { request.epubNavigationTarget == null }
        }

    private suspend fun loadDiskSnapshot(request: ReaderContentRequest): ReaderDiskSnapshot? {
        return localSnapshots.open(request)
    }

    private fun persistLatestLocalPosition() {
        val request = state.request ?: return
        val position = progressSync.latestPosition ?: return
        localSnapshots.persistPosition(request, position, progressSync.serverUpdatedAt)
    }

    private fun persistEpubSnapshot() {
        val reader = state.epubReader ?: return
        val readers = readerPayloadCache.snapshotEpubReaders(reader.bookId)
            .filter { it.contentRevision == reader.contentRevision }
        val resources = readerPayloadCache.snapshotEpubResources()
        val retainedResourcePaths = readerPayloadCache.snapshotEpubResourcePaths(reader.bookId)
        localSnapshots.saveEpubContent(readers, resources, retainedResourcePaths)
    }

    private fun persistMangaSnapshot() {
        val request = state.request ?: return
        val reader = activeMangaReader ?: return
        val images = state.mangaPageImages
        val retainedPageIndexes = (diskMangaPageIndexes + images.keys).filterTo(mutableSetOf()) {
            activeMangaPageIndexes.isEmpty() ||
                it.isRetainedMangaPage(activeMangaPageIndexes, state.cacheSettings)
        }
        diskMangaPageIndexes = retainedPageIndexes
        localSnapshots.saveMangaContent(request, reader, images, retainedPageIndexes)
    }

    private suspend fun loadCacheSettings(request: ReaderContentRequest) {
        val settings = runCatching { loadReaderCacheSettings() }
            .getOrDefault(state.cacheSettings)
        if (state.request != request) return
        readerPayloadCache.updateSettings(settings)
        publish(
            state.copy(
                cacheSettings = settings,
                mangaPageImages = state.mangaPageImages.trimmedMangaPages(
                    activePageIndexes = activeMangaPageIndexes,
                    settings = settings,
                ),
            ),
        )
        persistEpubSnapshot()
        persistMangaSnapshot()
    }

    private fun publishReaderFailure(request: ReaderContentRequest, error: Throwable) {
        if (state.request == request) {
            publish(
                state.copy(
                    isLoading = false,
                    error = error.userMessage(readerFailureMessage()),
                ),
            )
        }
    }

    private suspend fun loadMangaBytes(
        pathOrUrl: String,
        onProgress: suspend (Long, Long?) -> Unit,
    ): ByteArray = mangaImageLoadSemaphore.withPermit {
        loadBytes(pathOrUrl, onProgress)
    }

    private fun isCurrentMangaRequest(request: ReaderContentRequest, revision: String): Boolean =
        state.request == request && state.mangaReader?.contentRevision == revision

    private fun ReaderPosition.matchesCurrentReader(): Boolean {
        val request = state.request ?: return false
        val readerRevision = state.epubReader?.contentRevision ?: state.mangaReader?.contentRevision
        val selectedContentId = state.epubReader?.selectedChapterId
            ?: state.mangaReader?.selectedVolumeId

        return bookId == request.bookId &&
            contentRevision == readerRevision &&
            contentId == selectedContentId
    }

    private suspend fun awaitMatchingPrewarm(request: ReaderContentRequest) {
        if (prewarmKey == Triple(request.bookId, request.bookType, request.mangaOptions)) {
            prewarmJob?.join()
        }
    }

    private fun cancelContentRequests(keepPrewarm: Boolean = false) {
        if (!keepPrewarm) {
            prewarmJob?.cancel()
            prewarmJob = null
            prewarmKey = null
        }
        readerJob?.cancel()
        readerJob = null
        mangaPageJobs.values.forEach { it.cancel() }
        mangaPageJobs.clear()
    }

    private fun publish(nextState: ReaderContentUiState) {
        val entry = pendingEntry
        val target = if (entry != null && nextState.request?.entry === entry && !nextState.isLoading) {
            nextState.resolveEntry(entry)
        } else null
        state = if (target == null) nextState else {
            pendingEntry = null
            nextState.copy(
                restoredPosition = target,
                positionRestoreToken = "entry-" + (++entrySequence),
            )
        }
        onStateChange(state)
    }
}

private const val MangaImageLoadConcurrency = 4
