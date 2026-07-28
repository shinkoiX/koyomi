package app.koyomi.feature.catalog

import org.junit.Assert.assertEquals
import org.junit.Test

class CatalogModelsTest {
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
}
