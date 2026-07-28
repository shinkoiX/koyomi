package app.koyomi.android

import app.koyomi.shared.catalog.LocalBook
import app.koyomi.shared.catalog.LocalCatalog
import app.koyomi.shared.catalog.LocalCollection
import app.koyomi.shared.catalog.LocalShelf
import app.koyomi.shared.network.ReaderChapterDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AppModelMappersTest {
    @Test
    fun preservesCatalogPresentationState() {
        val catalog = localCatalog()

        val catalogUiState = catalog.toCatalogUiState()
        val book = catalogUiState.books.single()
        val collection = catalogUiState.collections.single()

        assertEquals("/api/assets/covers/book.webp", book.coverUrl)
        assertEquals("/api/assets/covers/book.thumb.webp", book.coverThumbnailUrl)
        assertEquals("Recently", book.lastRead)
        assertTrue(book.isCompleted)
        assertFalse(book.isStandalone)
        assertTrue(catalogUiState.libraryBooks.isEmpty())
        assertEquals("shelf-1", collection.shelfId)
        assertEquals(listOf("book-1"), collection.bookIds)
        assertEquals("upload", collection.sourceType)
        assertEquals(listOf("/api/assets/covers/book.thumb.webp"), collection.coverUrls)
        assertEquals("Library", catalogUiState.shelves.single().title)
        assertEquals(listOf(book), catalogUiState.booksForCollection("shelf-1", "collection-1"))
    }

    @Test
    fun mapsRealBookContentFieldsForTheDetailViews() {
        val chapter = ReaderChapterDto(
            id = "volume-2",
            title = "Volume 2",
            majorTitle = "Collected Edition",
            order = 1,
            pageCount = 184,
            coverThumbnail = "/api/assets/covers/volume-2.thumb.webp",
            isCompleted = true,
        ).toCatalogChapter()

        assertEquals("volume-2", chapter.id)
        assertEquals("Collected Edition", chapter.majorTitle)
        assertEquals(184, chapter.pageCount)
        assertEquals("/api/assets/covers/volume-2.thumb.webp", chapter.coverThumbnailUrl)
        assertTrue(chapter.isCompleted)
    }

    @Test
    fun usesTheWebDescriptionFallbackCopy() {
        val book = localCatalog().books.single().copy(description = "").toCatalogBook()

        assertEquals("No description available.", book.description)
    }

    @Test
    fun preservesHomeCoverAndCompletionState() {
        val home = localCatalog().toHomeUiState()

        assertEquals(
            listOf("/api/assets/covers/book.thumb.webp"),
            home.shelves.single().coverUrls,
        )
        assertEquals("/api/assets/covers/book.thumb.webp", home.readingBooks.single().coverUrl)
        assertTrue(home.readingBooks.single().isCompleted)
        assertEquals("/api/assets/covers/book.thumb.webp", home.recentlyAdded.single().coverUrl)
    }

    private fun localCatalog() = LocalCatalog(
        shelves = listOf(
            LocalShelf(
                id = "shelf-1",
                name = "Library",
                bookType = "NovelPublished",
                bookCount = 1,
                coverUrls = listOf("/api/assets/covers/book.thumb.webp"),
            ),
        ),
        books = listOf(
            LocalBook(
                id = "book-1",
                shelfId = "shelf-1",
                bookType = "NovelPublished",
                title = "Contract Book",
                author = "Contract Author",
                description = "Description",
                publisher = "Publisher",
                language = "en",
                publishedAt = "2026-01-01",
                isbn = "9780000000000",
                serialUrl = "https://example.test/series",
                serialStartedAt = "2025-01-01",
                serialUpdatedAt = "2026-01-01",
                subjects = listOf("Fantasy"),
                coverUrl = "/api/assets/covers/book.webp",
                coverThumbnailUrl = "/api/assets/covers/book.thumb.webp",
                isFavorite = true,
                isCompleted = true,
                isStandalone = false,
                progress = 42,
                chapter = "Chapter 4",
                lastRead = "Recently",
                added = "Today",
                isCurrentlyReading = true,
                recentReadingOrder = 0,
                recentlyAddedOrder = 0,
            ),
        ),
        collections = listOf(
            LocalCollection(
                id = "collection-1",
                shelfId = "shelf-1",
                name = "Series",
                bookCount = 1,
                bookIds = listOf("book-1"),
                coverUrls = listOf("/api/assets/covers/book.thumb.webp"),
                sourceType = "upload",
            ),
        ),
        synchronizedAt = "2026-07-28T08:00:00.000Z",
    )
}
