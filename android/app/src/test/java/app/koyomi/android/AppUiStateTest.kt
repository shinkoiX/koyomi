package app.koyomi.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AppUiStateTest {
    @Test
    fun startsFromAnEmptyLocalProjection() {
        val state = AppUiState()

        assertTrue(state.catalog.books.isEmpty())
        assertTrue(state.search.results.isEmpty())
        assertEquals(ConnectionStage.Loading, state.connection.stage)
    }
}
