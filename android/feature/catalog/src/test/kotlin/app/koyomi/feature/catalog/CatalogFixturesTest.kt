package app.koyomi.feature.catalog

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CatalogFixturesTest {
    @Test
    fun fixtureIdsAreUniqueAndFavoritesProjectFromBooks() {
        val state = CatalogFixtures.populated

        assertEquals(state.books.size, state.books.map(CatalogBook::id).distinct().size)
        assertTrue(state.favoriteBooks.isNotEmpty())
        assertTrue(state.favoriteBooks.all(CatalogBook::isFavorite))
    }
}
