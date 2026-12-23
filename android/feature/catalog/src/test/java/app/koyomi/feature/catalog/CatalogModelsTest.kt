package app.koyomi.feature.catalog

import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Test

class CatalogModelsTest {
    @Test
    fun onlyACollectionBoundToItsSingleMangaBookOpensAVolumeGrid() {
        val series = CatalogFixtures.populated.collections.first().copy(
            id = "manga:book", bookIds = listOf("book"), bookCount = 7,
        )
        assertEquals("book", series.mangaBookId)
        assertEquals(null, series.copy(id = "upload:book").mangaBookId)
        assertEquals(null, series.copy(bookIds = listOf("other")).mangaBookId)
    }

    @Test
    fun focusesLastReadVolumeAndRotatesOnlySiblings() {
        val book = CatalogFixtures.populated.books.first().copy(type = CatalogBookType.Manga)
        val volumes = (1..7).map {
            CatalogChapter("$it", "Volume $it", null, it - 1, 180, "", false,
                if (it == 3) listOf(CatalogEntry("3", "Story", 10)) else emptyList())
        }
        val detail = detailSeries(book, volumes, emptyList(), null, "3")
        assertEquals("Story", detail.selected?.entries?.single()?.title)
        assertEquals(listOf("4", "5", "6", "7", "1", "2"), detail.siblings.map { it.id })
        val other = detailSeries(book, volumes, emptyList(), "7", "3")
        assertEquals(emptyList<CatalogEntry>(), other.selected?.entries)
        assertEquals("1", other.siblings.first().id)
        assertEquals("1", detailSeries(book, volumes, emptyList(), null, null).selected?.id)
        assertEquals(emptyList<CatalogChapter>(), detailSeries(book, volumes.take(1), emptyList(), null, null).siblings)
        assertEquals(listOf("2", "3", "4", "5", "6", "7"), afterCurrent(volumes) { it.id == "1" }.map { it.id })
        val series = volumes.map { SeriesBook(it.id, it.title, "") }
        val novel = book.copy(type = CatalogBookType.Epub, id = "3")
        assertEquals(detail.siblings.map { it.id }, detailSeries(novel, emptyList(), series, null, null).related.map { it.id })
    }

    @Test
    fun staggersOnlyTheFirstTwelveCatalogItems() {
        assertEquals(0L, catalogGridEntranceDelayMillis(0))
        assertEquals(198L, catalogGridEntranceDelayMillis(11))
        assertEquals(null, catalogGridEntranceDelayMillis(12))
    }

    @Test
    fun followsTheWebCatalogGridBreakpoints() {
        assertEquals(2, catalogGridColumnCount(767.dp))
        assertEquals(3, catalogGridColumnCount(768.dp))
        assertEquals(3, catalogGridColumnCount(1023.dp))
        assertEquals(5, catalogGridColumnCount(1024.dp))
    }

    @Test
    fun treatsZeroProgressAsNotStarted() {
        val book = CatalogFixtures.populated.books.first()

        assertEquals(false, book.copy(progress = null).hasReadingProgress)
        assertEquals(false, book.copy(progress = 0).hasReadingProgress)
        assertEquals(true, book.copy(progress = 1).hasReadingProgress)
    }

    @Test
    fun sortsTopLevelCatalogItemsLikeTheWebCatalog() {
        val referenceBook = CatalogFixtures.populated.books.first()
        val referenceCollection = CatalogFixtures.populated.collections.first()
        val state = CatalogUiState(
            books = listOf(
                referenceBook.copy(id = "book-10", title = "Book 10", isFavorite = true),
                referenceBook.copy(id = "book-2", title = "Book 2", isFavorite = true),
            ),
            collections = listOf(
                referenceCollection.copy(id = "watch", title = "Book 2", sourceType = "watch"),
                referenceCollection.copy(id = "upload-10", title = "Book 10"),
                referenceCollection.copy(id = "upload-2", title = "Book 2"),
            ),
        )

        assertEquals(listOf("Book 2", "Book 10"), state.libraryBooks.map(CatalogBook::title))
        assertEquals(listOf("Book 2", "Book 10"), state.favoriteBooks.map(CatalogBook::title))
        assertEquals(
            listOf("upload-2", "upload-10", "watch"),
            state.libraryCollections.map(CatalogCollection::id),
        )
    }

    @Test
    fun keepsCollectionBookOrderAndShelfScope() {
        val referenceBook = CatalogFixtures.populated.books.first()
        val referenceCollection = CatalogFixtures.populated.collections.first()
        val state = CatalogUiState(
            books = listOf(
                referenceBook.copy(id = "book-1", shelfId = "other"),
                referenceBook.copy(id = "book-1", shelfId = "shelf"),
                referenceBook.copy(id = "book-2", shelfId = "shelf"),
            ),
            collections = listOf(
                referenceCollection.copy(
                    id = "collection",
                    shelfId = "shelf",
                    bookIds = listOf("book-2", "book-1"),
                ),
            ),
        )

        assertEquals(
            listOf("book-2", "book-1"),
            state.booksForCollection("shelf", "collection").map(CatalogBook::id),
        )
        assertEquals(
            listOf("shelf", "shelf"),
            state.booksForCollection("shelf", "collection").map(CatalogBook::shelfId),
        )
    }

    @Test
    fun groupsOnlyAdjacentChaptersWithTheSameMajorTitle() {
        val chapters = listOf(
            chapter("chapter-1", "Part One", 0),
            chapter("chapter-2", "Part One", 1),
            chapter("interlude", null, 2),
            chapter("chapter-3", "Part One", 3),
        )

        val items = groupCatalogChapters(chapters)

        assertEquals(3, items.size)
        assertEquals(
            listOf("chapter-1", "chapter-2"),
            (items[0] as CatalogChapterDirectoryItem.Group).chapters.map(CatalogChapter::id),
        )
        assertEquals("interlude", (items[1] as CatalogChapterDirectoryItem.Chapter).chapter.id)
        assertEquals(
            listOf("chapter-3"),
            (items[2] as CatalogChapterDirectoryItem.Group).chapters.map(CatalogChapter::id),
        )
    }

    private fun chapter(id: String, majorTitle: String?, order: Int) = CatalogChapter(
        id = id,
        title = id,
        majorTitle = majorTitle,
        order = order,
        pageCount = null,
        coverThumbnailUrl = "",
        isCompleted = false,
    )
}
