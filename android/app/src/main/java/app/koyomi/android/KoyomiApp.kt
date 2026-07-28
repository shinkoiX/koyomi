package app.koyomi.android

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiTopLevelDestination
import app.koyomi.feature.catalog.BookDetailScreen
import app.koyomi.feature.catalog.CatalogAction
import app.koyomi.feature.catalog.CatalogGridScreen
import app.koyomi.feature.catalog.CatalogSearchScreen
import app.koyomi.feature.home.HomeAction
import app.koyomi.feature.home.HomeFixtures
import app.koyomi.feature.home.HomeScreen
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.manga.MangaReaderRoute
import app.koyomi.feature.settings.SettingsScreen
import app.koyomi.shared.navigation.AppDestination

@Composable
fun KoyomiApp(
    modifier: Modifier = Modifier,
    viewModel: KoyomiAppViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val navigation = appNavigation(state.destination, viewModel)

    when (state.destination) {
        AppDestination.Home -> HomeScreen(
            state = HomeFixtures.populated,
            navigation = navigation,
            onAction = { action -> handleHomeAction(action, viewModel) },
            modifier = modifier,
        )
        AppDestination.Library -> CatalogGridScreen(
            title = "Library",
            books = state.catalog.books,
            collections = state.catalog.collections,
            navigation = navigation,
            onAction = { action -> handleCatalogAction(action, viewModel) },
            modifier = modifier,
        )
        AppDestination.Favorites -> CatalogGridScreen(
            title = "Favorites",
            books = state.catalog.favoriteBooks,
            collections = emptyList(),
            navigation = navigation,
            onAction = { action -> handleCatalogAction(action, viewModel) },
            modifier = modifier,
        )
        AppDestination.Search -> CatalogSearchScreen(
            query = state.searchQuery,
            results = state.searchResults,
            navigation = navigation,
            onQueryChange = viewModel::updateSearchQuery,
            onOpenBook = viewModel::openBook,
            modifier = modifier,
        )
        AppDestination.BookDetail -> BookDetailScreen(
            book = state.catalog.books.first { book -> book.id == state.selectedBookId },
            navigation = navigation,
            onBack = viewModel::goBack,
            onToggleFavorite = { viewModel.toggleFavorite(state.selectedBookId) },
            onStartReading = viewModel::openReader,
            modifier = modifier,
        )
        AppDestination.EpubReader -> EpubReaderRoute(
            onBack = viewModel::goBack,
            modifier = modifier,
        )
        AppDestination.MangaReader -> MangaReaderRoute(
            onBack = viewModel::goBack,
            modifier = modifier,
        )
        AppDestination.Settings -> SettingsScreen(
            state = state.settings,
            navigation = navigation,
            onAction = viewModel::updateSettings,
            modifier = modifier,
        )
    }
}

private fun appNavigation(
    destination: AppDestination,
    viewModel: KoyomiAppViewModel,
) = KoyomiAppNavigation(
    selected = when (destination) {
        AppDestination.Home -> KoyomiTopLevelDestination.Home
        AppDestination.Library -> KoyomiTopLevelDestination.Library
        AppDestination.Favorites -> KoyomiTopLevelDestination.Favorites
        else -> null
    },
    onHome = { viewModel.navigate(AppDestination.Home) },
    onLibrary = { viewModel.navigate(AppDestination.Library) },
    onFavorites = { viewModel.navigate(AppDestination.Favorites) },
    onSearch = { viewModel.openTransient(AppDestination.Search) },
    onSettings = { viewModel.openTransient(AppDestination.Settings) },
    onProfile = { viewModel.openTransient(AppDestination.Settings) },
)

private fun handleHomeAction(
    action: HomeAction,
    viewModel: KoyomiAppViewModel,
) {
    when (action) {
        HomeAction.OpenFavorites -> viewModel.navigate(AppDestination.Favorites)
        HomeAction.OpenHome -> viewModel.navigate(AppDestination.Home)
        HomeAction.OpenLibrary,
        HomeAction.ViewAllShelves,
        is HomeAction.OpenShelf,
        -> viewModel.navigate(AppDestination.Library)
        HomeAction.OpenProfile,
        HomeAction.OpenSettings,
        -> viewModel.openTransient(AppDestination.Settings)
        HomeAction.OpenSearch -> viewModel.openTransient(AppDestination.Search)
        is HomeAction.OpenBook -> viewModel.openBook(action.bookId)
    }
}

private fun handleCatalogAction(
    action: CatalogAction,
    viewModel: KoyomiAppViewModel,
) {
    when (action) {
        is CatalogAction.OpenBook -> viewModel.openBook(action.bookId)
        is CatalogAction.OpenCollection -> Unit
        is CatalogAction.ToggleFavorite -> viewModel.toggleFavorite(action.bookId)
    }
}
