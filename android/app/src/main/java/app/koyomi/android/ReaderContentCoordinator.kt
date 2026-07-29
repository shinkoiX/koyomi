package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

data class ReaderContentRequest(
    val bookId: String,
    val bookType: CatalogBookType,
    val contentId: String?,
)

data class ReaderContentUiState(
    val request: ReaderContentRequest? = null,
    val epubReader: EpubReaderDto? = null,
    val mangaReader: MangaReaderDto? = null,
    val mangaPageImages: Map<Int, ByteArray> = emptyMap(),
    val loadingMangaPageIndexes: Set<Int> = emptySet(),
    val mangaPageErrors: Map<Int, String> = emptyMap(),
    val restoredPosition: ReaderPosition? = null,
    val isLoading: Boolean = false,
    val error: String? = null,
)

internal class ReaderContentCoordinator(
    private val scope: CoroutineScope,
    private val loadEpubReader: suspend (bookId: String, chapterId: String?) -> EpubReaderDto,
    private val loadMangaReader: suspend (bookId: String, volumeId: String?) -> MangaReaderDto,
    private val loadBytes: suspend (pathOrUrl: String) -> ByteArray,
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

    fun open(bookId: String, bookType: CatalogBookType, contentId: String?) {
        flushProgress()
        cancelContentRequests()
        val request = ReaderContentRequest(bookId, bookType, contentId)
        publish(ReaderContentUiState(request = request, isLoading = true))
        readerJob = scope.launch {
            when (bookType) {
                CatalogBookType.Epub -> loadEpub(request)
                CatalogBookType.Manga -> loadManga(request)
            }
        }
    }

    fun retry() {
        val request = state.request ?: return
        open(request.bookId, request.bookType, request.contentId)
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
                mangaPageErrors = state.mangaPageErrors - index,
            ),
        )
        val job = scope.launch {
            runCatching { loadBytes(page.imageUrl) }
                .onSuccess { bytes ->
                    if (isCurrentMangaRequest(request, revision)) {
                        publish(
                            state.copy(
                                mangaPageImages = state.mangaPageImages + (index to bytes),
                                loadingMangaPageIndexes = state.loadingMangaPageIndexes - index,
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
                mangaPageErrors = state.mangaPageErrors - index,
            ),
        )
        loadMangaPage(index)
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
        publish(ReaderContentUiState())
    }

    private suspend fun loadEpub(request: ReaderContentRequest) {
        val progress = loadRestorableProgress(request)
        runCatching {
            loadEpubReader(request.bookId, request.contentId ?: progress?.contentId)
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
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
    }

    private suspend fun loadManga(request: ReaderContentRequest) {
        val progress = loadRestorableProgress(request)
        runCatching {
            loadMangaReader(request.bookId, request.contentId ?: progress?.contentId)
        }
            .onSuccess { reader ->
                if (state.request == request) {
                    val restoredPosition = progress?.takeIf {
                        it.contentRevision == reader.contentRevision &&
                            it.contentId == reader.selectedVolumeId
                    }
                    lastSavedPosition = restoredPosition
                    publish(
                        state.copy(
                            mangaReader = reader,
                            restoredPosition = restoredPosition,
                            isLoading = false,
                            error = null,
                        ),
                    )
                    reader.pages.firstOrNull()?.let { page -> loadMangaPage(page.index) }
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
    }

    private suspend fun loadRestorableProgress(request: ReaderContentRequest): ReaderPosition? =
        runCatching { loadReadingProgress(request.bookId) }
            .getOrNull()
            ?.takeIf { request.contentId == null || request.contentId == it.contentId }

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
