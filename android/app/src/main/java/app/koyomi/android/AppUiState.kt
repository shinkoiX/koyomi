package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.catalog.CatalogUiState
import app.koyomi.feature.home.HomeUiState
import app.koyomi.feature.settings.SettingsFixtures
import app.koyomi.feature.settings.SettingsUiState
import app.koyomi.shared.navigation.AppDestination
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto

data class AppUiState(
    val connection: ConnectionUiState = ConnectionUiState(),
    val destination: AppDestination = AppDestination.Home,
    val backStack: List<AppDestination> = emptyList(),
    val selectedBookId: String? = null,
    val selectedShelfId: String? = null,
    val selectedCollectionId: String? = null,
    val searchQuery: String = "",
    val searchResults: List<CatalogBook> = emptyList(),
    val catalog: CatalogUiState = CatalogUiState(emptyList(), emptyList()),
    val home: HomeUiState = HomeUiState(emptyList(), emptyList(), emptyList()),
    val settings: SettingsUiState = SettingsFixtures.default,
    val syncMessage: String? = null,
    val epubReader: EpubReaderDto? = null,
    val mangaReader: MangaReaderDto? = null,
    val mangaPageImages: Map<Int, ByteArray> = emptyMap(),
    val readerLoading: Boolean = false,
    val readerError: String? = null,
)
