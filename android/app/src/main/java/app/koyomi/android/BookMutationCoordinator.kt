package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBook
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

data class BookMutationUiState(
    val pendingFavoriteBookIds: Set<String> = emptySet(),
    val pendingCompletedBookIds: Set<String> = emptySet(),
)

internal class BookMutationCoordinator(
    private val scope: CoroutineScope,
    private val readBook: (String) -> CatalogBook,
    private val updateBook: (String, (CatalogBook) -> CatalogBook) -> Unit,
    private val updateFavorite: suspend (String, Boolean) -> Unit,
    private val updateCompleted: suspend (String, Boolean) -> Unit,
    private val refreshCatalog: suspend () -> Unit,
    private val onMessage: (String) -> Unit,
    private val onStateChange: (BookMutationUiState) -> Unit,
) {
    private var state = BookMutationUiState()

    fun toggleFavorite(bookId: String) {
        setFavorite(listOf(bookId), !readBook(bookId).isFavorite)
    }

    fun toggleCompleted(bookId: String) {
        setCompleted(listOf(bookId), !readBook(bookId).isCompleted)
    }

    fun setFavorite(bookIds: List<String>, favorite: Boolean) {
        mutate(
            bookIds = bookIds,
            pending = state.pendingFavoriteBookIds,
            startPending = { targets ->
                publish(state.copy(pendingFavoriteBookIds = state.pendingFavoriteBookIds + targets))
            },
            finishPending = { targets ->
                publish(state.copy(pendingFavoriteBookIds = state.pendingFavoriteBookIds - targets))
            },
            readValue = CatalogBook::isFavorite,
            updateLocal = { book, value -> book.copy(isFavorite = value) },
            targetValue = favorite,
            updateRemote = { bookId -> updateFavorite(bookId, favorite) },
            fallbackMessage = "Favorite could not be changed.",
        )
    }

    fun setCompleted(bookIds: List<String>, completed: Boolean) {
        mutate(
            bookIds = bookIds,
            pending = state.pendingCompletedBookIds,
            startPending = { targets ->
                publish(state.copy(pendingCompletedBookIds = state.pendingCompletedBookIds + targets))
            },
            finishPending = { targets ->
                publish(state.copy(pendingCompletedBookIds = state.pendingCompletedBookIds - targets))
            },
            readValue = CatalogBook::isCompleted,
            updateLocal = { book, value -> book.copy(isCompleted = value) },
            targetValue = completed,
            updateRemote = { bookId -> updateCompleted(bookId, completed) },
            fallbackMessage = "Completion could not be changed.",
        )
    }

    private fun mutate(
        bookIds: List<String>,
        pending: Set<String>,
        startPending: (Set<String>) -> Unit,
        finishPending: (Set<String>) -> Unit,
        readValue: (CatalogBook) -> Boolean,
        updateLocal: (CatalogBook, Boolean) -> CatalogBook,
        targetValue: Boolean,
        updateRemote: suspend (String) -> Unit,
        fallbackMessage: String,
    ) {
        val targets = bookIds.distinct().filterNot(pending::contains)
        if (targets.isEmpty()) return
        val previousValues = targets.associateWith { readValue(readBook(it)) }
        targets.forEach { bookId ->
            updateBook(bookId) { book -> updateLocal(book, targetValue) }
        }
        val targetSet = targets.toSet()
        startPending(targetSet)

        scope.launch {
            val completedIds = mutableSetOf<String>()
            try {
                targets.forEach { bookId ->
                    updateRemote(bookId)
                    completedIds += bookId
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                targets.filterNot(completedIds::contains).forEach { bookId ->
                    updateBook(bookId) { book ->
                        updateLocal(book, previousValues.getValue(bookId))
                    }
                }
                onMessage(error.userMessage(fallbackMessage))
            } finally {
                finishPending(targetSet)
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

    private fun publish(nextState: BookMutationUiState) {
        state = nextState
        onStateChange(nextState)
    }
}
