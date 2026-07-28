package app.koyomi.shared.navigation

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class AppDestinationTest {
    @Test
    fun primaryDestinationsMatchThePersistentNavigation() {
        assertTrue(AppDestination.Home.isPrimary())
        assertTrue(AppDestination.Library.isPrimary())
        assertTrue(AppDestination.Favorites.isPrimary())
        assertFalse(AppDestination.Shelves.isPrimary())
        assertFalse(AppDestination.ShelfDetail.isPrimary())
        assertFalse(AppDestination.CollectionDetail.isPrimary())
        assertFalse(AppDestination.Search.isPrimary())
        assertFalse(AppDestination.BookDetail.isPrimary())
        assertFalse(AppDestination.Settings.isPrimary())
        assertFalse(AppDestination.EpubReader.isPrimary())
        assertFalse(AppDestination.MangaReader.isPrimary())
    }
}
