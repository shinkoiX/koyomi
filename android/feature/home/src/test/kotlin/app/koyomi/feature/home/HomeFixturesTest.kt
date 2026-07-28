package app.koyomi.feature.home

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
}
