package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.navigation.AppDestination
import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderNavigationTest {
    @Test
    fun epubBookOpensEpubReader() {
        assertEquals(AppDestination.EpubReader, readerDestination(CatalogBookType.Epub))
    }

    @Test
    fun mangaBookOpensNativeMangaReader() {
        assertEquals(AppDestination.MangaReader, readerDestination(CatalogBookType.Manga))
    }
}
