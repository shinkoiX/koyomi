package app.koyomi.android

import app.koyomi.feature.settings.SettingsPanel
import app.koyomi.shared.navigation.AppDestination

internal fun AppUiState.navigateToPrimary(destination: AppDestination): AppUiState = copy(
    destination = destination,
    backStack = emptyList(),
)

internal fun AppUiState.navigateToTransient(destination: AppDestination): AppUiState = copy(
    destination = destination,
    backStack = backStack + this.destination,
)

internal fun AppUiState.navigateToBook(bookId: String): AppUiState = copy(
    destination = AppDestination.BookDetail,
    backStack = backStack + destination,
    selectedBookId = bookId,
)

internal fun AppUiState.navigateToShelf(shelfId: String): AppUiState = copy(
    destination = AppDestination.ShelfDetail,
    backStack = backStack + destination,
    selectedShelfId = shelfId,
    selectedCollectionId = null,
)

internal fun AppUiState.navigateToCollection(
    shelfId: String,
    collectionId: String,
): AppUiState = copy(
    destination = AppDestination.CollectionDetail,
    backStack = backStack + destination,
    selectedShelfId = shelfId,
    selectedCollectionId = collectionId,
)

internal fun AppUiState.navigateToSettings(panel: SettingsPanel): AppUiState {
    val withPanel = copy(settings = settings.copy(activePanel = panel))
    return if (destination == AppDestination.Settings) {
        withPanel
    } else {
        withPanel.navigateToTransient(AppDestination.Settings)
    }
}

internal fun AppUiState.navigateToReader(destination: AppDestination): AppUiState = copy(
    destination = destination,
    backStack = if (this.destination == AppDestination.EpubReader ||
        this.destination == AppDestination.MangaReader
    ) {
        backStack
    } else {
        backStack + this.destination
    },
)

internal fun AppUiState.selectBook(bookId: String): AppUiState = copy(
    selectedBookId = bookId,
    selectedBookSnapshot = catalog.books.first { it.id == bookId },
)

internal fun AppUiState.navigateBack(): AppUiState = copy(
    destination = backStack.lastOrNull() ?: AppDestination.Home,
    backStack = backStack.dropLast(1),
)
