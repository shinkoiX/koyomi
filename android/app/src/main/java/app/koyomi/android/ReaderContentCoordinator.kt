package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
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
    val isLoading: Boolean = false,
    val error: String? = null,
)

internal class ReaderContentCoordinator(
    private val scope: CoroutineScope,
    private val loadEpubReader: suspend (bookId: String, chapterId: String?) -> EpubReaderDto,
    private val loadMangaReader: suspend (bookId: String, volumeId: String?) -> MangaReaderDto,
    private val loadBytes: suspend (pathOrUrl: String) -> ByteArray,
    private val readerFailureMessage: () -> String,
    private val mangaPageFailureMessage: () -> String,
    private val onStateChange: (ReaderContentUiState) -> Unit,
) {
    private var state = ReaderContentUiState()
    private var readerJob: Job? = null
    private val mangaPageJobs = mutableMapOf<Int, Job>()

    fun open(bookId: String, bookType: CatalogBookType, contentId: String?) {
        cancelRequests()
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

    fun reset() {
        cancelRequests()
        publish(ReaderContentUiState())
    }

    private suspend fun loadEpub(request: ReaderContentRequest) {
        runCatching { loadEpubReader(request.bookId, request.contentId) }
            .onSuccess { reader ->
                if (state.request == request) {
                    publish(state.copy(epubReader = reader, isLoading = false, error = null))
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
    }

    private suspend fun loadManga(request: ReaderContentRequest) {
        runCatching { loadMangaReader(request.bookId, request.contentId) }
            .onSuccess { reader ->
                if (state.request == request) {
                    publish(state.copy(mangaReader = reader, isLoading = false, error = null))
                    reader.pages.firstOrNull()?.let { page -> loadMangaPage(page.index) }
                }
            }
            .onFailure { error -> publishReaderFailure(request, error) }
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

    private fun isCurrentMangaRequest(request: ReaderContentRequest, revision: String): Boolean =
        state.request == request && state.mangaReader?.contentRevision == revision

    private fun cancelRequests() {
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
