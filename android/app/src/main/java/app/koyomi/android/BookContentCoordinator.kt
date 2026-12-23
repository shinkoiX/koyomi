package app.koyomi.android

import app.koyomi.feature.catalog.CatalogChapter
import app.koyomi.feature.catalog.CatalogEntry
import app.koyomi.feature.catalog.SeriesBook
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

data class BookContentUiState(
    val bookId: String? = null,
    val chapters: List<CatalogChapter> = emptyList(),
    val currentVolumeId: String? = null,
    val selectedVolumeId: String? = null,
    val currentPageIndex: Int? = null,
    val navigation: List<CatalogEntry>? = null,
    val series: List<SeriesBook> = emptyList(),
    val isLoading: Boolean = false,
    val isMutationPending: Boolean = false,
    val error: String? = null,
)

internal class BookContentCoordinator(
    private val scope: CoroutineScope,
    private val loadChapters: suspend (String) -> BookContentUiState,
    private val updateVolumeCompletion: suspend (String, String, Boolean, Boolean) -> Unit,
    private val refreshCatalog: suspend () -> Unit,
    private val onMessage: (String) -> Unit,
    private val onStateChange: (BookContentUiState) -> Unit,
) {
    private var state = BookContentUiState()
    private var loadJob: Job? = null
    private var requestId = 0
    private val previousVolumes = mutableListOf<String?>()

    fun load(bookId: String) {
        previousVolumes.clear()
        publish(BookContentUiState(bookId = bookId, isLoading = true))
        refreshChapters(bookId)
    }

    fun openVolume(id: String) {
        previousVolumes.clear()
        publish(state.copy(selectedVolumeId = id))
    }

    fun selectVolume(id: String) {
        previousVolumes.add(state.selectedVolumeId)
        publish(state.copy(selectedVolumeId = id))
    }

    fun previousVolume(): Boolean {
        if (previousVolumes.isEmpty()) return false
        publish(state.copy(selectedVolumeId = previousVolumes.removeAt(previousVolumes.lastIndex)))
        return true
    }

    private fun refreshChapters(bookId: String) {
        loadJob?.cancel()
        requestId += 1
        val currentRequestId = requestId
        loadJob = scope.launch {
            try {
                val content = loadChapters(bookId)
                if (requestId == currentRequestId) {
                    publish(content.copy(bookId = bookId, selectedVolumeId = state.selectedVolumeId))
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                if (requestId == currentRequestId) {
                    val message = error.userMessage("Contents could not be loaded.")
                    if (state.chapters.isEmpty()) {
                        publish(state.copy(isLoading = false, error = message))
                    } else {
                        publish(state.copy(isMutationPending = false))
                        onMessage(message)
                    }
                }
            }
        }
    }

    fun refreshProgress(bookId: String) {
        if (bookId == state.bookId && !state.isMutationPending) refreshChapters(bookId)
    }

    fun retry() {
        load(checkNotNull(state.bookId))
    }

    fun updateVolumeCompletion(
        volumeId: String,
        completed: Boolean,
        through: Boolean,
    ) {
        val bookId = checkNotNull(state.bookId)
        val previousChapters = state.chapters
        setChapterCompleted(volumeId, completed, through)
        scope.launch {
            try {
                updateVolumeCompletion(bookId, volumeId, completed, through)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                restoreChapters(bookId, previousChapters)
                onMessage(error.userMessage("Volume completion could not be changed."))
                return@launch
            }

            if (state.bookId == bookId) {
                refreshChapters(bookId)
            }
            try {
                refreshCatalog()
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                onMessage(error.userMessage("Catalog refresh could not be completed."))
            }
        }
    }

    private fun setChapterCompleted(chapterId: String, completed: Boolean, through: Boolean) {
        val chapterIndex = state.chapters.indexOfFirst { it.id == chapterId }
        publish(
            state.copy(
                chapters = state.chapters.mapIndexed { index, chapter ->
                    if (index == chapterIndex || through && index <= chapterIndex) {
                        chapter.copy(isCompleted = completed)
                    } else {
                        chapter
                    }
                },
                isMutationPending = true,
            ),
        )
    }

    private fun restoreChapters(bookId: String, chapters: List<CatalogChapter>) {
        if (state.bookId == bookId) {
            publish(state.copy(chapters = chapters, isMutationPending = false))
        }
    }

    private fun publish(nextState: BookContentUiState) {
        state = nextState
        onStateChange(nextState)
    }
}
