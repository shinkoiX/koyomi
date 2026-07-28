package app.koyomi.feature.home

import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class HomeFixturesTest {
    @Test
    fun populatedFixtureCoversEveryHomeSection() {
        val state = HomeFixtures.populated

        assertTrue(state.shelves.isNotEmpty())
        assertTrue(state.readingBooks.isNotEmpty())
        assertTrue(state.recentlyAdded.isNotEmpty())
        assertTrue(state.readingBooks.all { it.progress in 0..100 })
        assertEquals(state.shelves.map(HomeShelf::id).distinct().size, state.shelves.size)
    }

    @Test
    fun cardWidthsMatchTheResponsiveWebContract() {
        assertEquals(128.dp, homeShelfCardWidth(719.dp))
        assertEquals(160.dp, homeShelfCardWidth(720.dp))
        assertEquals(192.dp, homeShelfCardWidth(976.dp))

        assertEquals(144.dp, homeReadingCardWidth(591.dp))
        assertEquals(160.dp, homeReadingCardWidth(592.dp))
        assertEquals(176.dp, homeReadingCardWidth(720.dp))
        assertEquals(192.dp, homeReadingCardWidth(1232.dp))
    }
}
