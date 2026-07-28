package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.navigation.AppDestination
import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderNavigationTest {
    @Test
    fun epubBookOpensEpubReaderAndReturnsThroughBookDetail() {
        assertEquals(AppDestination.EpubReader, readerDestination(CatalogBookType.Epub))
        assertEquals(
            AppDestination.BookDetail,
            destinationAfterBack(AppDestination.EpubReader, AppDestination.Library),
        )
        assertEquals(
            AppDestination.Library,
            destinationAfterBack(AppDestination.BookDetail, AppDestination.Library),
        )
    }

    @Test
    fun mangaBookOpensNativeMangaReader() {
        assertEquals(AppDestination.MangaReader, readerDestination(CatalogBookType.Manga))
    }
}
