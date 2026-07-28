package app.koyomi.android

import app.koyomi.feature.catalog.CatalogFixtures
import app.koyomi.feature.home.HomeFixtures
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AppBookStateTest {
    @Test
    fun updatesEveryProjectionThatOwnsBookMutationState() {
        val source = CatalogFixtures.populated.books.first()
        val readingBook = HomeFixtures.populated.readingBooks.first().copy(id = source.id)
        val state = AppUiState(
            catalog = CatalogFixtures.populated,
            home = HomeFixtures.populated.copy(readingBooks = listOf(readingBook)),
            search = CatalogSearchUiState(results = listOf(source)),
            selectedBookSnapshot = source,
        )

        val updated = state.updateBook(source.id) {
            it.copy(isFavorite = false, isCompleted = true)
        }

        assertFalse(updated.catalog.books.first { it.id == source.id }.isFavorite)
        assertTrue(updated.catalog.books.first { it.id == source.id }.isCompleted)
        assertFalse(updated.home.readingBooks.single().isFavorite)
        assertTrue(updated.home.readingBooks.single().isCompleted)
        assertFalse(updated.search.results.single().isFavorite)
        assertTrue(updated.selectedBookSnapshot!!.isCompleted)
    }
}
