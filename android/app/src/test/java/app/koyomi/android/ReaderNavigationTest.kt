package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.navigation.AppDestination
import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderNavigationTest {
    @Test
    fun epubBookOpensEpubReaderAndReturnsThroughBookDetail() {
        val viewModel = KoyomiAppViewModel()
        val epubBook = viewModel.state.value.catalog.books.first { book ->
            book.type == CatalogBookType.Epub
        }

        viewModel.navigate(AppDestination.Library)
        viewModel.openBook(epubBook.id)
        viewModel.openReader()
        assertEquals(AppDestination.EpubReader, viewModel.state.value.destination)

        viewModel.goBack()
        assertEquals(AppDestination.BookDetail, viewModel.state.value.destination)
        viewModel.goBack()
        assertEquals(AppDestination.Library, viewModel.state.value.destination)
    }

    @Test
    fun mangaBookOpensNativeMangaReader() {
        val viewModel = KoyomiAppViewModel()
        val mangaBook = viewModel.state.value.catalog.books.first { book ->
            book.type == CatalogBookType.Manga
        }

        viewModel.openBook(mangaBook.id)
        viewModel.openReader()

        assertEquals(AppDestination.MangaReader, viewModel.state.value.destination)
    }
}
