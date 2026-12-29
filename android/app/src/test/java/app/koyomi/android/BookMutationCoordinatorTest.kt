package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.catalog.CatalogFixtures
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class BookMutationCoordinatorTest {
    @Test
    fun publishesOptimisticFavoriteAndRollsBackFailure() = runTest {
        val original = CatalogFixtures.populated.books.first().copy(isFavorite = false)
        var book = original
        var mutationState = BookMutationUiState()
        var message = ""
        val remoteGate = CompletableDeferred<Unit>()
        val coordinator = BookMutationCoordinator(
            scope = this,
            readBook = { book },
            updateBook = { _, transform -> book = transform(book) },
            updateFavorite = { _, _ ->
                remoteGate.await()
                error("offline")
            },
            updateCompleted = { _, _ -> },
            refreshCatalog = {},
            onMessage = { message = it },
            onStateChange = { mutationState = it },
        )

        coordinator.toggleFavorite(original.id)
        runCurrent()

        assertTrue(book.isFavorite)
        assertTrue(original.id in mutationState.pendingFavoriteBookIds)

        remoteGate.complete(Unit)
        advanceUntilIdle()

        assertFalse(book.isFavorite)
        assertTrue(mutationState.pendingFavoriteBookIds.isEmpty())
        assertEquals("Favorite could not be changed.", message)
    }

    @Test
    fun retainsCompletedBatchItemsAndRestoresUnattemptedItems() = runTest {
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

        advanceUntilIdle()

        assertTrue(books.getValue(remoteUpdates.first()).isCompleted)
        assertFalse(books.values.filterNot { it.id == remoteUpdates.first() }.any {
            it.isCompleted
        })
    }
}
