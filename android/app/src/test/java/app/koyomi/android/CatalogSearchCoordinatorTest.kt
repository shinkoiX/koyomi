package app.koyomi.android

import app.koyomi.feature.catalog.CatalogFixtures
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CatalogSearchCoordinatorTest {
    @Test
    fun debouncesSearchAndPublishesResults() = runBlocking {
        val queries = mutableListOf<String>()
        var state = CatalogSearchUiState()
        val coordinator = CatalogSearchCoordinator(
            scope = this,
            searchBooks = { query ->
                queries += query
                CatalogFixtures.populated.books.take(1)
            },
            onStateChange = { state = it },
        )

        coordinator.open()
        coordinator.updateQuery("m")
        assertTrue(state.results.isEmpty())
        assertFalse(state.isLoading)

        coordinator.updateQuery("mo")
        assertTrue(state.isLoading)
        delay(100)
        coordinator.updateQuery("moon")
        delay(300)

        assertEquals(listOf("moon"), queries)
        assertEquals(1, state.results.size)
        assertFalse(state.isLoading)
    }

    @Test
    fun closeClearsTheTransientSearchState() {
        var state = CatalogSearchUiState()
        val coordinator = CatalogSearchCoordinator(
            scope = kotlinx.coroutines.CoroutineScope(Dispatchers.Unconfined),
            searchBooks = { emptyList() },
            onStateChange = { state = it },
        )

        coordinator.open()
        coordinator.updateQuery("moon")
        coordinator.close()

        assertEquals(CatalogSearchUiState(), state)
    }
}
