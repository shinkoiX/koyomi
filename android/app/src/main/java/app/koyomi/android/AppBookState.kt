package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBook

internal fun AppUiState.updateBook(
    bookId: String,
    transform: (CatalogBook) -> CatalogBook,
): AppUiState {
    val updatedBook = transform(catalog.books.first { it.id == bookId })
    return copy(
        catalog = catalog.copy(
            books = catalog.books.map { book ->
                if (book.id == bookId) updatedBook else book
            },
        ),
        home = home.copy(
            readingBooks = home.readingBooks.map { book ->
                if (book.id == bookId) {
                    book.copy(
                        isCompleted = updatedBook.isCompleted,
                        isFavorite = updatedBook.isFavorite,
                    )
                } else {
                    book
                }
            },
        ),
        search = search.copy(
            results = search.results.map { book ->
                if (book.id == bookId) updatedBook else book
            },
        ),
        selectedBookSnapshot = selectedBookSnapshot?.let { book ->
            if (book.id == bookId) updatedBook else book
        },
    )
}
