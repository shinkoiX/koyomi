package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.MangaPageLoadProgress
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit

data class ReaderContentRequest(
    val bookId: String,
    val bookType: CatalogBookType,
    val contentId: String?,
    val fragment: String? = null,
    val mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
)

data class ReaderContentUiState(
    val request: ReaderContentRequest? = null,
    val epubReader: EpubReaderDto? = null,
    val mangaReader: MangaReaderDto? = null,
    val mangaPageImages: Map<Int, ByteArray> = emptyMap(),
    val loadingMangaPageIndexes: Set<Int> = emptySet(),
    val mangaPageProgress: Map<Int, MangaPageLoadProgress> = emptyMap(),
    val mangaPageErrors: Map<Int, String> = emptyMap(),
    val restoredPosition: ReaderPosition? = null,
    val isLoading: Boolean = false,
    val error: String? = null,
)

internal class ReaderContentCoordinator(
    private val scope: CoroutineScope,
    private val loadEpubReader: suspend (bookId: String, chapterId: String?) -> EpubReaderDto,
    private val loadMangaReader: suspend (
        bookId: String,
        volumeId: String?,
        options: MangaReaderRequestOptions,
    ) -> MangaReaderDto,
    private val loadBytes: suspend (
        pathOrUrl: String,
        onProgress: suspend (Long, Long?) -> Unit,
    ) -> ByteArray,
    private val loadReadingProgress: suspend (bookId: String) -> ReaderPosition?,
    private val saveReadingProgress: suspend (ReaderPosition) -> ReaderPosition,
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
    private var pendingPosition: ReaderPosition? = null
    private var lastSavedPosition: ReaderPosition? = null
    private var lastProjectionRefreshKey: String? = null
    private var refreshProjectionWhenIdle = false
    private val mangaImageLoadSemaphore = Semaphore(MangaImageLoadConcurrency)
    private val readerPayloadCache = ReaderPayloadCache(
        scope = scope,
        loadEpubReader = loadEpubReader,
        loadMangaReader = loadMangaReader,
        loadBytes = ::loadMangaBytes,
    )

    fun open(
        bookId: String,
        bookType: CatalogBookType,
        contentId: String?,
        fragment: String? = null,
        mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
        restorePosition: ReaderPosition? = null,
    ) {
        flushProgress()
        val request = ReaderContentRequest(bookId, bookType, contentId, fragment, mangaOptions)
        readerPayloadCache.prepareForOpen(
            currentRequest = state.request,
            currentReader = state.mangaReader,
            currentImages = state.mangaPageImages,
            nextRequest = request,
        )
        cancelContentRequests()
        publish(ReaderContentUiState(request = request, isLoading = true))
        readerJob = scope.launch {
            when (bookType) {
                CatalogBookType.Epub -> loadEpub(request, restorePosition)
                CatalogBookType.Manga -> loadManga(request, restorePosition)
            }
        }
    }

    fun retry() {
        val request = state.request ?: return
        open(
            request.bookId,
            request.bookType,
            request.contentId,
            request.fragment,
            request.mangaOptions,
            state.restoredPosition,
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
            fragment = null,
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
                        publish(
                            state.copy(
                                mangaPageImages = (state.mangaPageImages + (index to bytes))
                                    .nearestPages(index, MangaPageMemoryLimit),
                                loadingMangaPageIndexes = state.loadingMangaPageIndexes - index,
                                mangaPageProgress = state.mangaPageProgress - index,
                                mangaPageErrors = state.mangaPageErrors - index,
                            ),
                        )
                    }
                }
                .onFailure { error ->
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

    fun consumeTargetFragment() {
        val request = state.request ?: return
        if (request.fragment == null) return
        publish(state.copy(request = request.copy(fragment = null)))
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
        publish(ReaderContentUiState())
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
                            isLoading = false,
                            error = null,
                        ),
                    )
                    readerPayloadCache.loadedEpub(reader)
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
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
            request.fragment == null &&
                it.bookId == request.bookId &&
                it.contentId == request.contentId
        }
        ?: runCatching { loadReadingProgress(request.bookId) }
            .getOrNull()
            ?.takeIf {
                request.fragment == null &&
                    (request.contentId == null || request.contentId == it.contentId)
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
            runCatching { saveReadingProgress(position) }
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

    private fun ReaderContentUiState.withSavedPosition(
        position: ReaderPosition,
    ): ReaderContentUiState = copy(
        restoredPosition = position,
        epubReader = epubReader?.copy(
            chapters = epubReader.chapters.map { chapter ->
                if (position.contentProgress == 1f && chapter.id == position.contentId) {
                    chapter.copy(isCompleted = true)
                } else {
                    chapter
                }
            },
        ),
        mangaReader = mangaReader?.copy(
            volumes = mangaReader.volumes.map { volume ->
                if (position.contentProgress == 1f && volume.id == position.contentId) {
                    volume.copy(isCompleted = true)
                } else {
                    volume
                }
            },
        ),
    )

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

private val DefaultMangaReaderRequestOptions = MangaReaderRequestOptions(
    pageLayout = MangaResolvedPageLayout.Single,
    readingDirection = MangaReadingDirection.RightToLeft,
    includeCoverInDoublePage = false,
)

private const val MangaPageMemoryLimit = 24
private const val MangaImageLoadConcurrency = 4

private fun Map<Int, ByteArray>.nearestPages(
    centerIndex: Int,
    limit: Int,
): Map<Int, ByteArray> = entries
    .sortedBy { kotlin.math.abs(it.key - centerIndex) }
    .take(limit)
    .associate { it.toPair() }
