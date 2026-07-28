package app.koyomi.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AppUiStateTest {
    @Test
    fun searchMatchesTitlesAndAuthorsWithoutCaseSensitivity() {
        val state = AppUiState(searchQuery = "aoki")

        assertEquals(1, state.searchResults.size)
        assertTrue(state.searchResults.single().author.contains("Aoki"))
    }

    @Test
    fun blankSearchProjectsTheCompleteCatalog() {
        val state = AppUiState(searchQuery = " ")

        assertEquals(state.catalog.books, state.searchResults)
    }
}
