package app.koyomi.feature.reader.manga

import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MangaReaderViewModelTest {
    @Test
    fun adaptiveLayoutReflowsBetweenPortraitAndLandscape() {
        val viewModel = MangaReaderViewModel()
        viewModel.setPublication(
            MangaPublication(
                title = "Book",
                contentRevision = "revision",
                pageCount = 24,
            ),
        )

        assertTrue(viewModel.state.value.spreads.all { spread -> spread.pages.size == 1 })

        viewModel.setLandscape(true)

        val landscape = viewModel.state.value
        assertEquals(MangaPageLayout.Adaptive, landscape.pageLayout)
        assertEquals(listOf(0), landscape.spreads.first().pages.map { page -> page.index })
        assertEquals(listOf(2, 1), landscape.spreads[1].pages.map { page -> page.index })
    }

    @Test
    fun largePublicationCanReachTheLastSpreadWithoutLeavingBounds() {
        val viewModel = MangaReaderViewModel()
        viewModel.setPublication(
            MangaPublication(
                title = "Book",
                contentRevision = "revision",
                pageCount = 500,
            ),
        )
        viewModel.setPageLayout(MangaPageLayout.Double)
        viewModel.setReadingDirection(MangaReadingDirection.LeftToRight)

        val state = viewModel.state.value
        assertEquals(500, state.pageCount)
        assertFalse(state.spreads.isEmpty())

        viewModel.goToSpread(Int.MAX_VALUE)
        assertEquals(
            viewModel.state.value.spreads.lastIndex,
            viewModel.state.value.spreadIndex,
        )
    }
}
