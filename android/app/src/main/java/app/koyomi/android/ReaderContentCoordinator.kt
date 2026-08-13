package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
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
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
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
    private val onProgressProjectionChanged: suspend () -> Unit,
    private val readerFailureMessage: () -> String,
    private val mangaPageFailureMessage: () -> String,
    private val onStateChange: (ReaderContentUiState) -> Unit,
    private val progressSaveDelayMillis: Long = 800,
) {
    private var state = ReaderContentUiState()
    private var readerJob: Job? = null
    private val mangaPageJobs = mutableMapOf<Int, Job>()
    private var progressDebounceJob: Job? = null
    private var progressSaveJob: Job? = null
    private var progressRefreshJob: Job? = null
    private var pendingPosition: ReaderPosition? = null
    private var lastSavedPosition: ReaderPosition? = null
    private var lastProjectionRefreshKey: String? = null
    private var refreshProjectionWhenIdle = false
    private var activeMangaPageIndexes = emptySet<Int>()
    private val mangaImageLoadSemaphore = Semaphore(MangaImageLoadConcurrency)
    private val readerPayloadCache = ReaderPayloadCache(
        scope = scope,
        loadEpubReader = loadEpubReader,
        loadEpubReaders = loadEpubReaders,
        loadMangaReader = loadMangaReader,
        loadBytes = ::loadMangaBytes,
        onEpubCacheChanged = ::publishAdjacentEpubReaders,
    )

    fun open(
        bookId: String,
        bookType: CatalogBookType,
        contentId: String?,
        epubNavigationTarget: EpubNavigationTarget? = null,
        mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
        restorePosition: ReaderPosition? = null,
    ) {
        flushProgress()
        val currentRequest = state.request
        val shouldRefreshCacheSettings =
            currentRequest == null || currentRequest.bookId != bookId
        val request = ReaderContentRequest(
            bookId = bookId,
            bookType = bookType,
            contentId = contentId,
            epubNavigationTarget = epubNavigationTarget,
            mangaOptions = mangaOptions,
        )
        readerPayloadCache.prepareForOpen(
            currentRequest = state.request,
            currentReader = state.mangaReader,
            currentImages = state.mangaPageImages,
            nextRequest = request,
        )
        cancelContentRequests()
        activeMangaPageIndexes = emptySet()
        when (bookType) {
            CatalogBookType.Epub -> {
                readerPayloadCache.takeCachedEpub(bookId, contentId)?.let { reader ->
                    publishCachedEpub(request, reader, restorePosition)
                    return
                }
            }
            CatalogBookType.Manga -> {
                readerPayloadCache.takeCachedManga(bookId, contentId, mangaOptions)
                    ?.let { cached ->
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
                loadCacheSettings(request)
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

    fun loadMangaPage(index: Int) {
        val reader = state.mangaReader ?: return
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
                loadMangaBytes(page.imageUrl) { receivedBytes, totalBytes ->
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
        }
    }

    fun refreshCacheSettings() {
        val request = state.request ?: return
        scope.launch {
            loadCacheSettings(request)
            if (state.request != request) return@launch
            state.epubReader?.let(readerPayloadCache::loadedEpub)
            state.mangaReader?.let { reader ->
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
        if (progressRefreshJob?.isActive == true) return
        progressRefreshJob = scope.launch {
            val latest = runCatching { loadReadingProgress(request.bookId) }.getOrNull()
                ?: return@launch
            val knownUpdatedAt = lastSavedPosition?.updatedAt ?: state.restoredPosition?.updatedAt
            if (state.request?.bookId != request.bookId ||
                !latest.updatedAt.isNewerThan(knownUpdatedAt)
            ) {
                return@launch
            }

            progressDebounceJob?.cancel()
            progressDebounceJob = null
            pendingPosition = null
            lastSavedPosition = latest
            val currentRevision = state.epubReader?.contentRevision
                ?: state.mangaReader?.contentRevision
            val currentContentId = state.epubReader?.selectedChapterId
                ?: state.mangaReader?.selectedVolumeId
            if (latest.contentRevision != currentRevision || latest.contentId != currentContentId) {
                open(
                    bookId = request.bookId,
                    bookType = request.bookType,
                    contentId = latest.contentId,
                    epubNavigationTarget = null,
                    mangaOptions = request.mangaOptions,
                    restorePosition = latest,
                )
            } else {
                publish(
                    state.copy(
                        restoredPosition = latest,
                        positionRestoreToken = latest.updatedAt,
                    ),
                )
            }
        }
    }

    suspend fun loadEpubResource(path: String): ByteArray =
        readerPayloadCache.loadEpubResource(path)

    fun consumeEpubNavigationTarget() {
        val request = state.request ?: return
        if (request.epubNavigationTarget == null) return
        publish(state.copy(request = request.copy(epubNavigationTarget = null)))
    }

    fun updateProgress(position: ReaderPosition) {
        if (!position.matchesCurrentReader()) return
        if (position == pendingPosition || position == lastSavedPosition) return

        pendingPosition = position
        progressDebounceJob?.cancel()
        val job = scope.launch(start = CoroutineStart.LAZY) {
            delay(progressSaveDelayMillis)
            progressDebounceJob = null
            startProgressSave()
        }
        progressDebounceJob = job
        job.start()
    }

    fun flushProgress() {
        if (pendingPosition != null || progressSaveJob?.isActive == true) {
            refreshProjectionWhenIdle = true
        }
        progressDebounceJob?.cancel()
        progressDebounceJob = null
        startProgressSave()
    }

    fun reset() {
        flushProgress()
        cancelContentRequests()
        readerPayloadCache.clear()
        activeMangaPageIndexes = emptySet()
        progressRefreshJob?.cancel()
        progressRefreshJob = null
        publish(ReaderContentUiState(cacheSettings = state.cacheSettings))
    }

    private suspend fun loadEpub(
        request: ReaderContentRequest,
        restorePosition: ReaderPosition?,
    ) {
        val progress = loadRestorableProgress(request, restorePosition)
        runCatching {
            val chapterId = request.contentId ?: progress?.contentId
            readerPayloadCache.loadEpub(request.bookId, chapterId)
        }
            .onSuccess { reader ->
                if (state.request == request) {
                    val restoredPosition = progress?.takeIf {
                        it.contentRevision == reader.contentRevision &&
                            it.contentId == reader.selectedChapterId
                    }
                    lastSavedPosition = restoredPosition
                    publish(
                        state.copy(
                            epubReader = reader,
                            restoredPosition = restoredPosition,
                            positionRestoreToken = restoredPosition?.updatedAt,
                            isLoading = false,
                            error = null,
                        ),
                    )
                    readerPayloadCache.loadedEpub(reader)
                    publishAdjacentEpubReaders()
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
    }

    private fun publishCachedEpub(
        request: ReaderContentRequest,
        reader: EpubReaderDto,
        restorePosition: ReaderPosition?,
    ) {
        val restoredPosition = restorePosition?.takeIf {
            it.contentRevision == reader.contentRevision &&
                it.contentId == reader.selectedChapterId
        }
        lastSavedPosition = restoredPosition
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
                positionRestoreToken = restoredPosition?.updatedAt,
                isLoading = false,
                error = null,
            ),
        )
        readerPayloadCache.loadedEpub(reader)
        publishAdjacentEpubReaders()
    }

    private fun publishCachedManga(
        request: ReaderContentRequest,
        cached: CachedMangaVolume,
        restorePosition: ReaderPosition?,
    ) {
        val reader = cached.reader
        val restoredPosition = restorePosition?.takeIf {
            it.contentRevision == reader.contentRevision &&
                it.contentId == reader.selectedVolumeId
        }
        lastSavedPosition = restoredPosition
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
                positionRestoreToken = restoredPosition?.updatedAt,
                isLoading = false,
                error = null,
            ),
        )
        reader.pages.firstOrNull()?.let { page -> loadMangaPage(page.index) }
        readerPayloadCache.loadedManga(request, reader, cached.images)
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
        val progress = loadRestorableProgress(request, restorePosition)
        runCatching {
            val volumeId = request.contentId ?: progress?.contentId
            readerPayloadCache.loadManga(
                request.bookId,
                volumeId,
                request.mangaOptions,
            )
        }
            .onSuccess { cached ->
                val reader = cached.reader
                if (state.request == request) {
                    val restoredPosition = progress?.takeIf {
                        it.contentRevision == reader.contentRevision &&
                            it.contentId == reader.selectedVolumeId
                    }
                    lastSavedPosition = restoredPosition
                    publish(
                        state.copy(
                            mangaReader = reader,
                            mangaPageImages = cached.images,
                            loadingMangaPageIndexes = emptySet(),
                            mangaPageProgress = emptyMap(),
                            mangaPageErrors = emptyMap(),
                            restoredPosition = restoredPosition,
                            positionRestoreToken = restoredPosition?.updatedAt,
                            isLoading = false,
                            error = null,
                        ),
                    )
                    reader.pages.firstOrNull()?.let { page -> loadMangaPage(page.index) }
                    readerPayloadCache.loadedManga(request, reader, cached.images)
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
    }

    private suspend fun loadRestorableProgress(
        request: ReaderContentRequest,
        restorePosition: ReaderPosition?,
    ): ReaderPosition? = restorePosition
        ?.takeIf {
            request.epubNavigationTarget == null &&
                it.bookId == request.bookId &&
                it.contentId == request.contentId
        }
        ?: if (request.contentId != null) {
            null
        } else {
            runCatching { loadReadingProgress(request.bookId) }
                .getOrNull()
                ?.takeIf {
                    request.epubNavigationTarget == null
                }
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

    private fun startProgressSave() {
        if (progressSaveJob?.isActive == true) return
        val position = pendingPosition ?: return
        pendingPosition = null
        val job = scope.launch(start = CoroutineStart.LAZY) {
            runCatching {
                val expectedUpdatedAt = lastSavedPosition?.updatedAt
                    ?: loadReadingProgress(position.bookId)?.also {
                        lastSavedPosition = it
                    }?.updatedAt
                saveReadingProgress(position, expectedUpdatedAt)
            }
                .onSuccess { savedPosition ->
                    lastSavedPosition = savedPosition
                    val isCurrentReader = savedPosition.matchesCurrentReader()
                    if (isCurrentReader) {
                        publish(state.withSavedPosition(savedPosition))
                    }
                    refreshProgressProjection(savedPosition, isCurrentReader)
                }
        }
        progressSaveJob = job
        job.invokeOnCompletion {
            if (progressSaveJob === job) {
                progressSaveJob = null
            }
            if (pendingPosition != null && progressDebounceJob == null) {
                startProgressSave()
            }
        }
        job.start()
    }

    private suspend fun refreshProgressProjection(
        position: ReaderPosition,
        isCurrentReader: Boolean,
    ) {
        val isTerminal = position.contentProgress == 1f || position.bookProgress == 1f
        val isForcedRefresh = refreshProjectionWhenIdle && pendingPosition == null
        if (isCurrentReader && !isTerminal && !isForcedRefresh) return
        val key = "${position.bookId}:${position.contentId}:${position.contentRevision}:" +
            "${position.contentProgress}:${position.bookProgress}"
        if (lastProjectionRefreshKey == key) return
        lastProjectionRefreshKey = key
        if (isForcedRefresh) {
            refreshProjectionWhenIdle = false
        }
        onProgressProjectionChanged()
    }

    private fun cancelContentRequests() {
        readerJob?.cancel()
        readerJob = null
        mangaPageJobs.values.forEach { it.cancel() }
        mangaPageJobs.clear()
    }

    private fun publish(nextState: ReaderContentUiState) {
        state = nextState
        onStateChange(nextState)
    }
}

private fun String?.isNewerThan(other: String?): Boolean =
    this != null && (other == null || this > other)

private const val MangaImageLoadConcurrency = 4
