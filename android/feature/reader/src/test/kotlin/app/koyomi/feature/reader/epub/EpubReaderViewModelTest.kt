package app.koyomi.feature.reader.epub

import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class EpubReaderViewModelTest {
    @Test
    fun aSinglePageRestoredAtBookEndDoesNotResetToZero() {
        val viewModel = EpubReaderViewModel()
        val end = ReaderPosition("book", "last", "Last", "v1", 0, 0f, 1f, 1f)
        viewModel.setPublication(
            EpubPublication(
                bookId = "book", title = "Title", author = "Author", chapters = listOf(chapter("last", "Last")),
                selectedChapterId = "last", chapterTitle = "Last", contentRevision = "v1",
                paragraphs = listOf("End"), restoredPosition = end, navigationTarget = null,
            ),
        )
        val restored = viewModel.onBridgeEvent(EpubBridgeEvent.Progress(0, 1, 0, 0f, 0f))
        assertEquals(1f, restored?.bookProgress)
        assertEquals(EpubReaderNavigation.BookBoundary, viewModel.navigateNext())
    }

    @Test
    fun appliesInitialPublicationAndAppearanceTogether() {
        val viewModel = EpubReaderViewModel()
        val appearance = epubReaderAppearanceDefaults.copy(fontSize = 23f, lineHeight = 2f)
        val publication = EpubPublication(
            bookId = "book-1",
            title = "Book",
            author = "Author",
            chapters = listOf(chapter("chapter-2", "Chapter 2")),
            selectedChapterId = "chapter-2",
            chapterTitle = "Chapter 2",
            contentRevision = "revision-1",
            paragraphs = listOf("First", "Second"),
            restoredPosition = null,
            navigationTarget = null,
        )

        viewModel.setReader(publication, appearance)

        assertEquals(publication.paragraphs, viewModel.state.value.paragraphs)
        assertEquals(appearance, viewModel.state.value.appearance)
    }

    @Test
    fun startsWithoutFixtureContentAndPublishesTheServerChapter() {
        val viewModel = EpubReaderViewModel()

        assertEquals("", viewModel.state.value.title)
        assertNull(viewModel.state.value.paragraphs)

        viewModel.setPublication(
            EpubPublication(
                bookId = "book-1",
                title = "Book",
                author = "Author",
                chapters = listOf(chapter("chapter-2", "Chapter 2")),
                selectedChapterId = "chapter-2",
                chapterTitle = "Chapter 2",
                contentRevision = "revision-1",
                paragraphs = listOf("First", "Second"),
                restoredPosition = null,
                navigationTarget = null,
            ),
        )

        assertEquals("Book", viewModel.state.value.title)
        assertEquals("Chapter 2", viewModel.state.value.chapterTitle)
        assertEquals(listOf("First", "Second"), viewModel.state.value.paragraphs)
        assertEquals(2, viewModel.state.value.paragraphCount)
    }

    @Test
    fun restoresAndPublishesAStableParagraphPosition() {
        val viewModel = EpubReaderViewModel()
        val restored = ReaderPosition(
            bookId = "book-1",
            contentId = "chapter-2",
            contentTitle = "Chapter 2",
            contentRevision = "revision-1",
            anchorIndex = 8,
            anchorOffsetPx = 12f,
            contentProgress = 0.4f,
            bookProgress = 0.7f,
        )
        viewModel.setPublication(
            EpubPublication(
                bookId = "book-1",
                title = "Book",
                author = "Author",
                chapters = listOf(
                    chapter("chapter-1", "Chapter 1", 0),
                    chapter("chapter-2", "Chapter 2", 1),
                ),
                selectedChapterId = "chapter-2",
                chapterTitle = "Chapter 2",
                contentRevision = "revision-1",
                paragraphs = listOf("First", "Second"),
                restoredPosition = restored,
                navigationTarget = null,
            ),
        )

        assertEquals(restored, viewModel.state.value.position)
        assertEquals("chapter-1", viewModel.state.value.previousChapterId)

        val position = viewModel.onBridgeEvent(
            EpubBridgeEvent.Progress(
                pageIndex = 3,
                pageCount = 6,
                paragraphIndex = 9,
                paragraphOffsetPx = 16f,
                chapterProgress = 0.6f,
            ),
        )

        assertNotNull(position)
        assertEquals(9, position?.anchorIndex)
        assertEquals(0.8f, position?.bookProgress ?: 0f, 0.001f)

        viewModel.setAppearance(
            viewModel.state.value.appearance.copy(readingMode = EpubReadingMode.PageTurn),
        )

        assertEquals(position, viewModel.state.value.position)
        assertEquals(3, viewModel.state.value.pageIndex)
    }

    @Test
    fun appliesANewerForegroundRestoreToTheSameChapter() {
        val viewModel = EpubReaderViewModel()
        val initial = ReaderPosition(
            bookId = "book-1",
            contentId = "chapter-2",
            contentTitle = "Chapter 2",
            contentRevision = "revision-1",
            anchorIndex = 2,
            anchorOffsetPx = 0f,
            contentProgress = 0.2f,
            bookProgress = 0.2f,
        )
        val publication = EpubPublication(
            bookId = "book-1",
            title = "Book",
            author = "Author",
            chapters = listOf(chapter("chapter-2", "Chapter 2")),
            selectedChapterId = "chapter-2",
            chapterTitle = "Chapter 2",
            contentRevision = "revision-1",
            paragraphs = listOf("First", "Second"),
            restoredPosition = initial,
            navigationTarget = null,
            restoreToken = "2026-08-13T08:00:00.000Z",
        )
        viewModel.setPublication(publication)
        viewModel.onBridgeEvent(
            EpubBridgeEvent.Progress(
                pageIndex = 3,
                pageCount = 6,
                paragraphIndex = 5,
                paragraphOffsetPx = 0f,
                chapterProgress = 0.5f,
            ),
        )

        viewModel.setPublication(
            publication.copy(
                restoredPosition = initial.copy(anchorIndex = 8),
                restoreToken = "2026-08-13T09:00:00.000Z",
            ),
        )

        assertEquals(8, viewModel.state.value.position?.anchorIndex)
    }

    @Test
    fun appliesAppearanceAndIssuesClampedPageCommands() {
        val viewModel = EpubReaderViewModel()
        val appearance = epubReaderAppearanceDefaults.copy(
            readingDirection = EpubReadingDirection.Vertical,
            readingMode = EpubReadingMode.PageTurn,
            fontSize = 22f,
        )

        viewModel.setAppearance(appearance)
        viewModel.onBridgeEvent(
            EpubBridgeEvent.Progress(
                pageIndex = 2,
                pageCount = 5,
                paragraphIndex = 0,
                paragraphOffsetPx = 0f,
                chapterProgress = 0.5f,
            ),
        )
        viewModel.goToPage(Int.MAX_VALUE)

        assertEquals(appearance, viewModel.state.value.appearance)
        assertEquals(EpubReaderCommandType.GoToPage, viewModel.state.value.command?.type)
        assertEquals(4, viewModel.state.value.command?.pageIndex)
    }

    @Test
    fun clearsTheSelectionThroughTheRendererCommand() {
        val viewModel = EpubReaderViewModel()
        viewModel.onBridgeEvent(
            EpubBridgeEvent.SelectionChanged(
                app.koyomi.shared.reader.EpubSelection(
                    startPage = 1,
                    endPage = 2,
                    text = "Across pages",
                    leftPx = 0f,
                    topPx = 0f,
                    rightPx = 100f,
                    bottomPx = 100f,
                ),
            ),
        )

        viewModel.clearSelection()

        assertNull(viewModel.state.value.selection)
        assertEquals(
            EpubReaderCommandType.ClearSelection,
            viewModel.state.value.command?.type,
        )
    }

    @Test
    fun retainsTheEndTargetUntilTheRendererAppliesIt() {
        val viewModel = EpubReaderViewModel()
        viewModel.setPublication(
            EpubPublication(
                bookId = "book-1",
                title = "Book",
                author = "Author",
                chapters = listOf(chapter("chapter-1", "Chapter 1")),
                selectedChapterId = "chapter-1",
                chapterTitle = "Chapter 1",
                contentRevision = "revision-1",
                paragraphs = listOf("First", "Second"),
                restoredPosition = null,
                navigationTarget = EpubNavigationTarget.End,
            ),
        )

        assertEquals(EpubNavigationTarget.End, viewModel.state.value.navigationTarget)

        viewModel.onBridgeEvent(EpubBridgeEvent.NavigationTargetApplied)

        assertNull(viewModel.state.value.navigationTarget)
    }

    @Test
    fun entersThePreviousChapterAtTheEndAndTheNextChapterAtTheStart() {
        val viewModel = EpubReaderViewModel()
        viewModel.setPublication(
            EpubPublication(
                bookId = "book-1",
                title = "Book",
                author = "Author",
                chapters = listOf(
                    chapter("chapter-1", "Chapter 1", 0),
                    chapter("chapter-2", "Chapter 2", 1),
                    chapter("chapter-3", "Chapter 3", 2),
                ),
                selectedChapterId = "chapter-2",
                chapterTitle = "Chapter 2",
                contentRevision = "revision-1",
                paragraphs = listOf("First", "Second"),
                restoredPosition = null,
                navigationTarget = null,
            ),
        )

        assertEquals(
            EpubReaderNavigation.Chapter("chapter-1", EpubNavigationTarget.End),
            viewModel.navigatePrevious(),
        )
        assertEquals(
            EpubReaderNavigation.Chapter("chapter-3", EpubNavigationTarget.Start),
            viewModel.navigateNext(),
        )
    }

    @Test
    fun scrollPullNavigatesDirectlyBetweenChapters() {
        val viewModel = readerWithThreeChapters()
        viewModel.onBridgeEvent(
            EpubBridgeEvent.Progress(
                pageIndex = 2,
                pageCount = 5,
                paragraphIndex = 3,
                paragraphOffsetPx = 0f,
                chapterProgress = 0.6f,
            ),
        )

        assertEquals(
            EpubReaderNavigation.Chapter("chapter-1", EpubNavigationTarget.End),
            viewModel.navigatePrevious(),
        )
        assertEquals(
            EpubReaderNavigation.Chapter("chapter-3", EpubNavigationTarget.Start),
            viewModel.navigateNext(),
        )
        assertNull(viewModel.state.value.command)
    }

    @Test
    fun pageTurnNavigationStillMovesWithinTheChapterFirst() {
        val viewModel = readerWithThreeChapters()
        viewModel.setAppearance(
            viewModel.state.value.appearance.copy(readingMode = EpubReadingMode.PageTurn),
        )
        viewModel.onBridgeEvent(
            EpubBridgeEvent.Progress(
                pageIndex = 2,
                pageCount = 5,
                paragraphIndex = 3,
                paragraphOffsetPx = 0f,
                chapterProgress = 0.5f,
            ),
        )

        assertEquals(EpubReaderNavigation.PageTurnIssued, viewModel.navigatePrevious())
        assertEquals(EpubReaderCommandType.Previous, viewModel.state.value.command?.type)
        assertEquals(EpubReaderNavigation.PageTurnIssued, viewModel.navigateNext())
        assertEquals(EpubReaderCommandType.Next, viewModel.state.value.command?.type)
    }
}

private fun readerWithThreeChapters() = EpubReaderViewModel().apply {
    setPublication(
        EpubPublication(
            bookId = "book-1",
            title = "Book",
            author = "Author",
            chapters = listOf(
                chapter("chapter-1", "Chapter 1", 0),
                chapter("chapter-2", "Chapter 2", 1),
                chapter("chapter-3", "Chapter 3", 2),
            ),
            selectedChapterId = "chapter-2",
            chapterTitle = "Chapter 2",
            contentRevision = "revision-1",
            paragraphs = listOf("First", "Second"),
            restoredPosition = null,
            navigationTarget = null,
        ),
    )
}

private fun chapter(id: String, title: String, order: Int = 0) = ReaderContentItem(
    id = id,
    title = title,
    order = order,
    isCompleted = false,
    majorTitle = null,
    pageCount = null,
    coverThumbnail = null,
)
