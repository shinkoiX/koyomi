package app.koyomi.android

import app.koyomi.feature.catalog.CatalogFixtures
import app.koyomi.feature.catalog.CatalogUiState
import app.koyomi.feature.settings.SettingsFixtures
import app.koyomi.feature.settings.SettingsUiState
import app.koyomi.shared.navigation.AppDestination

data class AppUiState(
    val destination: AppDestination = AppDestination.Home,
    val returnDestination: AppDestination = AppDestination.Home,
    val selectedBookId: String = CatalogFixtures.populated.books.first().id,
    val searchQuery: String = "",
    val catalog: CatalogUiState = CatalogFixtures.populated,
    val settings: SettingsUiState = SettingsFixtures.default,
) {
    val searchResults
        get() = if (searchQuery.isBlank()) {
            catalog.books
        } else {
            catalog.books.filter { book ->
                book.title.contains(searchQuery, ignoreCase = true) ||
                    book.author.contains(searchQuery, ignoreCase = true)
            }
        }
}
