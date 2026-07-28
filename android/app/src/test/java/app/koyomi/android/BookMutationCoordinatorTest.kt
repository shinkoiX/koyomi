package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.catalog.CatalogFixtures
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BookMutationCoordinatorTest {
    @Test
    fun publishesOptimisticFavoriteAndRollsBackFailure() = runBlocking {
        val original = CatalogFixtures.populated.books.first().copy(isFavorite = false)
        var book = original
        var mutationState = BookMutationUiState()
        var message = ""
        val coordinator = coordinator(
            scopeBook = { book },
            updateBook = { transform -> book = transform(book) },
            updateFavorite = { _, _ ->
                delay(1)
                error("offline")
            },
            onMessage = { message = it },
            onStateChange = { mutationState = it },
        )

        coordinator.toggleFavorite(original.id)

        assertTrue(book.isFavorite)
        assertTrue(original.id in mutationState.pendingFavoriteBookIds)

        delay(10)

        assertFalse(book.isFavorite)
        assertTrue(mutationState.pendingFavoriteBookIds.isEmpty())
        assertEquals("Favorite could not be changed.", message)
    }

    @Test
    fun retainsCompletedBatchItemsAndRestoresUnattemptedItems() = runBlocking {
        val books = CatalogFixtures.populated.books.take(3)
            .associateBy(CatalogBook::id)
            .toMutableMap()
        val remoteUpdates = mutableListOf<String>()
        val coordinator = BookMutationCoordinator(
            scope = this,
            readBook = books::getValue,
            updateBook = { bookId, transform ->
                books[bookId] = transform(books.getValue(bookId))
            },
            updateFavorite = { _, _ -> },
            updateCompleted = { bookId, _ ->
                remoteUpdates += bookId
                if (remoteUpdates.size == 2) error("offline")
            },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = {},
        )

        coordinator.setCompleted(books.keys.toList(), completed = true)
        assertTrue(books.values.all(CatalogBook::isCompleted))

        delay(1)

        assertTrue(books.getValue(remoteUpdates.first()).isCompleted)
        assertFalse(books.values.filterNot { it.id == remoteUpdates.first() }.any {
            it.isCompleted
        })
    }

    private fun coordinator(
        scopeBook: () -> CatalogBook,
        updateBook: ((CatalogBook) -> CatalogBook) -> Unit,
        updateFavorite: suspend (String, Boolean) -> Unit,
        onMessage: (String) -> Unit,
        onStateChange: (BookMutationUiState) -> Unit,
    ) = BookMutationCoordinator(
        scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Unconfined),
        readBook = { scopeBook() },
        updateBook = { _, transform -> updateBook(transform) },
        updateFavorite = updateFavorite,
        updateCompleted = { _, _ -> },
        refreshCatalog = {},
        onMessage = onMessage,
        onStateChange = onStateChange,
    )
}
