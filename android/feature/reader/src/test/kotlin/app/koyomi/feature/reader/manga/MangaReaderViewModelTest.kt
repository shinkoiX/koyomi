package app.koyomi.feature.reader.manga

import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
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
                bookId = "book-1",
                title = "Book",
                author = "Author",
                contentRevision = "revision",
                pages = pages(24),
                volumes = listOf(volume()),
                selectedVolumeId = "volume-1",
                selectedVolumeTitle = "Volume 1",
                restoredPosition = null,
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
                bookId = "book-1",
                title = "Book",
                author = "Author",
                contentRevision = "revision",
                pages = pages(500),
                volumes = listOf(volume(pageCount = 500)),
                selectedVolumeId = "volume-1",
                selectedVolumeTitle = "Volume 1",
                restoredPosition = null,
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

    @Test
    fun restoresSourcePageAndKeepsItAcrossLayoutChanges() {
        val viewModel = MangaReaderViewModel()
        val splitPages = listOf(
            MangaPage(0, "Page 1", 0.69f, listOf(0)),
            MangaPage(1, "Page 2 left", 0.69f, listOf(1)),
            MangaPage(2, "Page 2 right", 0.69f, listOf(1)),
            MangaPage(3, "Page 3", 0.69f, listOf(2)),
        )
        viewModel.setPublication(
            MangaPublication(
                bookId = "book-1",
                title = "Book",
                author = "Author",
                contentRevision = "revision",
                pages = splitPages,
                volumes = listOf(volume(pageCount = 3)),
                selectedVolumeId = "volume-1",
                selectedVolumeTitle = "Volume 1",
                restoredPosition = ReaderPosition(
                    bookId = "book-1",
                    contentId = "volume-1",
                    contentTitle = "Volume 1",
                    contentRevision = "revision",
                    anchorIndex = 1,
                    anchorOffsetPx = 1f,
                    contentProgress = 0.5f,
                    bookProgress = 0.5f,
                ),
            ),
        )

        assertEquals(2, viewModel.state.value.spreadIndex)

        viewModel.setPageLayout(MangaPageLayout.Double)

        assertTrue(
            viewModel.state.value.spreads[viewModel.state.value.spreadIndex]
                .pages
                .any { it.index == 2 },
        )

        viewModel.goToSpread(Int.MAX_VALUE)
        val completed = viewModel.state.value.position
        assertEquals(2, completed?.anchorIndex)
        assertEquals(1f, completed?.contentProgress ?: 0f, 0.001f)
        assertEquals(1f, completed?.bookProgress ?: 0f, 0.001f)
    }
}

private fun pages(count: Int) = List(count) { index ->
    MangaPage(index, "Page ${index + 1}", 0.69f)
}

private fun volume(pageCount: Int = 24) = ReaderContentItem(
    id = "volume-1",
    title = "Volume 1",
    order = 0,
    isCompleted = false,
    majorTitle = null,
    pageCount = pageCount,
    coverThumbnail = null,
)
