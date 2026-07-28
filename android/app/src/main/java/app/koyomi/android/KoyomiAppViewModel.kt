package app.koyomi.android

import androidx.lifecycle.ViewModel
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.settings.SettingsAction
import app.koyomi.shared.navigation.AppDestination
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

class KoyomiAppViewModel : ViewModel() {
    private val mutableState = MutableStateFlow(AppUiState())
    val state = mutableState.asStateFlow()

    fun navigate(destination: AppDestination) {
        mutableState.update { current ->
            current.copy(
                destination = destination,
                returnDestination = if (destination.isTransient()) {
                    current.returnDestination
                } else {
                    destination
                },
            )
        }
    }

    fun openTransient(destination: AppDestination) {
        mutableState.update { current ->
            current.copy(
                destination = destination,
                returnDestination = current.destination.takeUnless(AppDestination::isTransient)
                    ?: current.returnDestination,
            )
        }
    }

    fun openBook(bookId: String) {
        mutableState.update { current ->
            current.copy(
                destination = AppDestination.BookDetail,
                returnDestination = current.destination.takeUnless(AppDestination::isTransient)
                    ?: current.returnDestination,
                selectedBookId = bookId,
            )
        }
    }

    fun openReader() {
        mutableState.update { current ->
            val selectedBook = current.catalog.books.first { book ->
                book.id == current.selectedBookId
            }
            current.copy(
                destination = when (selectedBook.type) {
                    CatalogBookType.Epub -> AppDestination.EpubReader
                    CatalogBookType.Manga -> AppDestination.MangaReader
                },
            )
        }
    }

    fun goBack() {
        mutableState.update { current ->
            current.copy(
                destination = when (current.destination) {
                    AppDestination.EpubReader,
                    AppDestination.MangaReader,
                    -> AppDestination.BookDetail
                    else -> current.returnDestination
                },
            )
        }
    }

    fun updateSearchQuery(query: String) {
        mutableState.update { current -> current.copy(searchQuery = query) }
    }

    fun toggleFavorite(bookId: String) {
        mutableState.update { current ->
            current.copy(
                catalog = current.catalog.copy(
                    books = current.catalog.books.map { book ->
                        if (book.id == bookId) {
                            book.copy(isFavorite = !book.isFavorite)
                        } else {
                            book
                        }
                    },
                ),
            )
        }
    }

    fun updateSettings(action: SettingsAction) {
        mutableState.update { current ->
            current.copy(
                settings = when (action) {
                    SettingsAction.ToggleDownloadOnWifiOnly -> current.settings.copy(
                        downloadOnWifiOnly = !current.settings.downloadOnWifiOnly,
                    )
                    SettingsAction.ToggleKeepScreenAwake -> current.settings.copy(
                        keepScreenAwake = !current.settings.keepScreenAwake,
                    )
                    SettingsAction.ToggleSyncReadingState -> current.settings.copy(
                        syncReadingState = !current.settings.syncReadingState,
                    )
                    else -> current.settings
                },
            )
        }
    }
}

private fun AppDestination.isTransient(): Boolean =
    this == AppDestination.Search ||
        this == AppDestination.BookDetail ||
        this == AppDestination.EpubReader ||
        this == AppDestination.MangaReader ||
        this == AppDestination.Settings
