package app.koyomi.feature.reader.manga

import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MangaReaderViewModelTest {
    @Test
    fun volumeChangeWaitsForConfirmationAndCancelKeepsThePage() {
        val model = MangaReaderViewModel()
        val first = volume(2).copy(volumeNumber = 0.0)
        val second = first.copy(id = "volume-2", order = 1, volumeNumber = 0.5)
        val book = publication(pages(2)).copy(volumes = listOf(first, second))
        model.setPublication(book)
        model.goToSpread(1)
        val initial = model.state.value

        model.requestVolumeChange(second.id)
        assertEquals(initial.copy(pendingVolumeId = second.id), model.state.value)
        model.dismissVolumeChange()
        assertEquals(initial, model.state.value)
        assertEquals(null, model.confirmVolumeChange())

        model.requestVolumeChange(second.id)
        assertEquals(second.id, model.confirmVolumeChange())
        assertEquals(null, model.confirmVolumeChange())
        model.setPublication(book.copy(selectedVolumeId = second.id))
        model.requestVolumeChange(first.id)
        assertEquals(first.id, model.confirmVolumeChange())

        model.requestVolumeChange(first.id)
        model.setPublication(book)
        assertEquals(null, model.confirmVolumeChange())
    }

    @Test
    fun adaptiveLayoutRequestsServerDoublePagesAtDesktopWidth() {
        val viewModel = MangaReaderViewModel()
        viewModel.setPublication(publication(pages(24)))

        assertTrue(viewModel.state.value.spreads.all { spread -> spread.pages.size == 1 })

        val options = viewModel.setViewportWidth(1_200f)

        assertEquals(MangaResolvedPageLayout.Double, options.pageLayout)

        viewModel.setPublication(
            publication(
                listOf(
                    MangaPage(0, "Cover", 0.69f, listOf(0)),
                    MangaPage(1, "Pages 2–3", 1.38f, listOf(1, 2)),
                ),
            ),
        )

        val landscape = viewModel.state.value
        assertEquals(MangaPageLayout.Adaptive, landscape.pageLayout)
        assertEquals(listOf(0), landscape.spreads.first().pages.single().sourcePageIndexes)
        assertEquals(listOf(1, 2), landscape.spreads[1].pages.single().sourcePageIndexes)
    }

    @Test
    fun largePublicationCanReachTheLastSpreadWithoutLeavingBounds() {
        val viewModel = MangaReaderViewModel()
        viewModel.setPublication(publication(pages(500), pageCount = 500))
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
    fun keepsTheChapterStartOnTheSecondPageOfASpread() {
        val model = MangaReaderViewModel()
        val target = ReaderPosition("book-1", "volume-1", "Volume 1", "revision", 2, 0f, 0.5f, 0.5f)
        model.setPublication(
            publication(
                listOf(
                    MangaPage(0, "Cover", 0.7f, listOf(0)),
                    MangaPage(1, "Spread", 1.4f, listOf(1, 2)),
                    MangaPage(2, "End", 0.7f, listOf(3)),
                ),
                restoredPosition = target,
            ),
        )
        assertEquals(1, model.state.value.spreadIndex)
        assertEquals(2, model.currentPosition()?.anchorIndex)
        model.setPublication(publication(pages(4)))
        assertEquals(2, model.state.value.spreadIndex)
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
            publication(
                pages = splitPages,
                pageCount = 3,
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
        viewModel.setPublication(
            publication(
                pages = listOf(
                    MangaPage(0, "Page 1", 0.69f, listOf(0)),
                    MangaPage(1, "Pages 2–3", 1.38f, listOf(1, 2)),
                ),
                pageCount = 3,
            ),
        )

        assertTrue(
            viewModel.state.value.spreads[viewModel.state.value.spreadIndex]
                .pages
                .single()
                .sourcePageIndexes
                .contains(1),
        )

        viewModel.goToSpread(Int.MAX_VALUE)
        val completed = viewModel.state.value.position
        assertEquals(1, completed?.anchorIndex)
        assertEquals(1f, completed?.contentProgress ?: 0f, 0.001f)
        assertEquals(1f, completed?.bookProgress ?: 0f, 0.001f)
    }

    @Test
    fun appliesANewerForegroundRestoreToTheSameVolume() {
        val viewModel = MangaReaderViewModel()
        val initial = ReaderPosition(
            bookId = "book-1",
            contentId = "volume-1",
            contentTitle = "Volume 1",
            contentRevision = "revision",
            anchorIndex = 1,
            anchorOffsetPx = 0f,
            contentProgress = 0.25f,
            bookProgress = 0.25f,
        )
        viewModel.setPublication(
            publication(
                pages = pages(10),
                restoredPosition = initial,
                restoreToken = "2026-08-13T08:00:00.000Z",
            ),
        )
        viewModel.goToSpread(5)

        viewModel.setPublication(
            publication(
                pages = pages(10),
                restoredPosition = initial.copy(anchorIndex = 8),
                restoreToken = "2026-08-13T09:00:00.000Z",
            ),
        )

        assertEquals(8, viewModel.state.value.spreadIndex)
    }

    @Test
    fun appliesTheCompleteAppearanceAndReturnsResolvedServerOptions() {
        val viewModel = MangaReaderViewModel()
        viewModel.setViewportWidth(1_200f)
        val appearance = mangaReaderAppearanceDefaults.copy(
            backgroundColor = MangaBackgroundColor.White,
            doublePageIncludesCover = true,
            pageLayoutMode = MangaPageLayout.Adaptive,
            pageScale = 135,
            pageTurnDirection = MangaReadingDirection.LeftToRight,
            readingMode = MangaReadingMode.Scroll,
        )

        val options = viewModel.setAppearance(appearance)

        assertEquals(MangaBackgroundColor.White, viewModel.state.value.backgroundColor)
        assertEquals(135, viewModel.state.value.pageScale)
        assertEquals(MangaReadingMode.Scroll, viewModel.state.value.readingMode)
        assertEquals(MangaResolvedPageLayout.Double, options.pageLayout)
        assertEquals(MangaReadingDirection.LeftToRight, options.readingDirection)
        assertTrue(options.includeCoverInDoublePage)
    }

    @Test
    fun matchesPublicationDetectsStaleStateAcrossVolumeLayoutAndRestoreChanges() {
        val viewModel = MangaReaderViewModel()
        val firstVolume = volume(20).copy(id = "volume-1", title = "Volume 1", order = 0)
        val secondVolume = volume(15).copy(id = "volume-2", title = "Volume 2", order = 1)
        val firstPublication = publication(pages(20)).copy(
            volumes = listOf(firstVolume, secondVolume),
            selectedVolumeId = firstVolume.id,
            selectedVolumeTitle = firstVolume.title,
        )
        val secondPublication = firstPublication.copy(
            pages = pages(15),
            selectedVolumeId = secondVolume.id,
            selectedVolumeTitle = secondVolume.title,
        )

        assertTrue(viewModel.state.value.matchesPublication(null))
        assertFalse(viewModel.state.value.matchesPublication(firstPublication))

        viewModel.setPublication(firstPublication)
        viewModel.goToSpread(19)
        assertTrue(viewModel.state.value.matchesPublication(firstPublication))
        assertFalse(viewModel.state.value.matchesPublication(secondPublication))

        viewModel.setPublication(secondPublication)
        assertTrue(viewModel.state.value.matchesPublication(secondPublication))
        assertEquals(0, viewModel.state.value.spreadIndex)

        val doublePagePublication = secondPublication.copy(
            pages = listOf(
                MangaPage(0, "Cover", 0.69f, listOf(0)),
                MangaPage(1, "Pages 2–3", 1.38f, listOf(1, 2)),
            ),
        )
        assertFalse(viewModel.state.value.matchesPublication(doublePagePublication))

        val restoredPublication = secondPublication.copy(restoreToken = "entry-1")
        assertFalse(viewModel.state.value.matchesPublication(restoredPublication))
    }

    @Test
    fun endPositionReturnsLastSpreadWithFullProgress() {
        val viewModel = MangaReaderViewModel()
        viewModel.setPublication(publication(pages(5)))

        val end = viewModel.endPosition()
        assertEquals(4, end?.anchorIndex)
        assertEquals(1f, end?.contentProgress)
        assertEquals(1f, end?.bookProgress)
    }
}

private fun pages(count: Int) = List(count) { index ->
    MangaPage(index, "Page ${index + 1}", 0.69f)
}

private fun publication(
    pages: List<MangaPage>,
    pageCount: Int = pages.size,
    restoredPosition: ReaderPosition? = null,
    restoreToken: String? = null,
) = MangaPublication(
    bookId = "book-1",
    title = "Book",
    author = "Author",
    contentRevision = "revision",
    pages = pages,
    volumes = listOf(volume(pageCount)),
    selectedVolumeId = "volume-1",
    selectedVolumeTitle = "Volume 1",
    restoredPosition = restoredPosition,
    restoreToken = restoreToken,
)

private fun volume(pageCount: Int = 24) = ReaderContentItem(
    id = "volume-1",
    title = "Volume 1",
    order = 0,
    isCompleted = false,
    majorTitle = null,
    pageCount = pageCount,
    coverThumbnail = null,
)
