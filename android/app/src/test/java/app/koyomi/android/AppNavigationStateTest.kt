package app.koyomi.android

import app.koyomi.feature.settings.SettingsPanel
import app.koyomi.shared.navigation.AppDestination
import org.junit.Assert.assertEquals
import org.junit.Test

class AppNavigationStateTest {
    @Test
    fun restoresTheNestedShelfAndCollectionRouteChain() {
        val shelf = AppUiState()
            .navigateToTransient(AppDestination.Shelves)
            .navigateToShelf("shelf-1")
        val collection = shelf.navigateToCollection("shelf-1", "collection-1")
        val book = collection.navigateToBook("book-1")

        assertEquals(
            listOf(
                AppDestination.Home,
                AppDestination.Shelves,
                AppDestination.ShelfDetail,
                AppDestination.CollectionDetail,
            ),
            book.backStack,
        )
        assertEquals(AppDestination.CollectionDetail, book.navigateBack().destination)
        assertEquals(AppDestination.ShelfDetail, collection.navigateBack().destination)
        assertEquals(AppDestination.Shelves, shelf.navigateBack().destination)
    }

    @Test
    fun searchResultReturnsToTheUnderlyingRoute() {
        val book = AppUiState(destination = AppDestination.Library)
            .navigateToBook("book-1")

        assertEquals(listOf(AppDestination.Library), book.backStack)
        assertEquals(AppDestination.Library, book.navigateBack().destination)
    }

    @Test
    fun topLevelNavigationClearsHistory() {
        val state = AppUiState(destination = AppDestination.CollectionDetail)
            .copy(backStack = listOf(AppDestination.Home, AppDestination.ShelfDetail))
            .navigateToPrimary(AppDestination.Favorites)

        assertEquals(AppDestination.Favorites, state.destination)
        assertEquals(emptyList<AppDestination>(), state.backStack)
        assertEquals(AppDestination.Home, state.navigateBack().destination)
    }

    @Test
    fun profileAndThemeUseSeparateSettingsPanelsWithoutDuplicatingHistory() {
        val theme = AppUiState(destination = AppDestination.Library)
            .navigateToSettings(SettingsPanel.Theme)
        val profile = theme.navigateToSettings(SettingsPanel.User)

        assertEquals(AppDestination.Settings, profile.destination)
        assertEquals(SettingsPanel.User, profile.settings.activePanel)
        assertEquals(listOf(AppDestination.Library), profile.backStack)
    }
}
