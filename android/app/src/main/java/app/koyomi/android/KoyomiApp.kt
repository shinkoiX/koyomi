package app.koyomi.android

import android.app.Activity
import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.ui.Alignment
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.LocalKoyomiCoverImageLoader
import app.koyomi.core.designsystem.KoyomiTopLevelDestination
import app.koyomi.feature.catalog.BookDetailScreen
import app.koyomi.feature.catalog.BookSeriesTransition
import app.koyomi.feature.catalog.MangaSeriesScreen
import app.koyomi.feature.catalog.CatalogAction
import app.koyomi.feature.catalog.CatalogDesktopSearch
import app.koyomi.feature.catalog.CatalogGridScreen
import app.koyomi.feature.catalog.CatalogMobileSearchOverlay
import app.koyomi.feature.catalog.CatalogShelfGridScreen
import app.koyomi.feature.home.HomeAction
import app.koyomi.feature.home.HomeScreen
import app.koyomi.feature.settings.SettingsPanel
import app.koyomi.shared.navigation.AppDestination

@Composable
fun KoyomiApp(
    onLaunchOidc: (String) -> Unit,
    modifier: Modifier = Modifier,
    viewModel: KoyomiAppViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val username by viewModel.username.collectAsStateWithLifecycle()
    val password by viewModel.password.collectAsStateWithLifecycle()
    val context = LocalContext.current
    var readerChromeVisible by rememberSaveable { mutableStateOf(false) }
    val isReaderDestination = state.destination == AppDestination.EpubReader ||
        state.destination == AppDestination.MangaReader

    LaunchedEffect(state.connection.externalAuthUrl) {
        state.connection.externalAuthUrl?.let { url ->
            context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)))
            viewModel.consumeExternalAuthUrl()
        }
    }

    LaunchedEffect(isReaderDestination, readerChromeVisible) {
        val window = (context as Activity).window
        val controller = WindowCompat.getInsetsController(
            window,
            window.decorView,
        )
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.isAppearanceLightStatusBars = true
        val systemBars = readerSystemBarsVisibility(
            isReaderDestination = isReaderDestination,
            chromeVisible = readerChromeVisible,
        )
        if (!systemBars.navigationBarVisible) {
            controller.hide(WindowInsetsCompat.Type.navigationBars())
        } else {
            controller.show(WindowInsetsCompat.Type.navigationBars())
        }
        if (!systemBars.statusBarVisible) {
            controller.hide(WindowInsetsCompat.Type.statusBars())
        } else {
            controller.show(WindowInsetsCompat.Type.statusBars())
        }
        if (!isReaderDestination) readerChromeVisible = false
    }

    LifecycleResumeEffect(state.connection.stage) {
        if (state.connection.stage == ConnectionStage.Ready) {
            viewModel.refreshCatalog()
            viewModel.startForegroundUpdates()
        }
        onPauseOrDispose {
            viewModel.readerActions.flushProgress()
            viewModel.stopForegroundUpdates()
        }
    }

    if (state.connection.stage != ConnectionStage.Ready) {
        ConnectionScreen(
            state = state.connection,
            username = username,
            password = password,
            onServerAddressChange = viewModel::updateServerAddress,
            onAllowSelfSignedChange = viewModel::updateAllowSelfSigned,
            onUsernameChange = viewModel::updateUsername,
            onPasswordChange = viewModel::updatePassword,
            onConnect = viewModel::connect,
            onConfirmSecurityWarning = viewModel::confirmSecurityWarning,
            onDismissSecurityWarning = viewModel::dismissSecurityWarning,
            onLogin = viewModel::login,
            onOpenOidc = {
                viewModel.beginOidcLogin()?.let(onLaunchOidc)
            },
            onBrowseOffline = viewModel::browseOffline,
            modifier = modifier,
        )
        return
    }

    if (state.isStartupReaderResumePending) {
        Box(
            modifier = modifier.fillMaxSize(),
            contentAlignment = Alignment.Center,
        ) {
            CircularProgressIndicator()
        }
        return
    }

    val openSearchResult = { bookId: String ->
        viewModel.closeSearch()
        viewModel.openBook(bookId)
    }
    val navigation = appNavigation(
        destination = state.destination,
        viewModel = viewModel,
        desktopSearch = {
            CatalogDesktopSearch(
                query = state.search.query,
                results = state.search.results,
                isLoading = state.search.isLoading,
                error = state.search.error,
                onQueryChange = viewModel::updateSearchQuery,
                onClose = viewModel::closeSearch,
                onOpenBook = openSearchResult,
            )
        },
    )
    val saveableStateHolder = rememberSaveableStateHolder()
    val seriesTransition = remember(state.destination) { BookSeriesTransition() }

    BackHandler(enabled = state.search.isOpen) {
        viewModel.closeSearch()
    }
    BackHandler(
        enabled = !state.search.isOpen && state.backStack.isNotEmpty(),
    ) {
        viewModel.goBack()
    }

    CompositionLocalProvider(LocalKoyomiCoverImageLoader provides viewModel.coverImageLoader) {
        Box(modifier = Modifier.fillMaxSize()) {
            saveableStateHolder.SaveableStateProvider(state.destinationStateKey()) {
                when (state.destination) {
                    AppDestination.Home -> HomeScreen(
                        state = state.home,
                        navigation = navigation,
                        onAction = { action -> handleHomeAction(action, viewModel) },
                        pendingCompletedBookIds = state.bookMutations.pendingCompletedBookIds,
                        pendingFavoriteBookIds = state.bookMutations.pendingFavoriteBookIds,
                        modifier = modifier,
                    )
                    AppDestination.Library -> CatalogGridScreen(
                        title = stringResource(R.string.koyomi_library),
                        books = state.catalog.libraryBooks,
                        collections = state.catalog.libraryCollections,
                        navigation = navigation,
                        onAction = { action -> handleCatalogAction(action, viewModel) },
                        emptyTitle = stringResource(R.string.koyomi_no_library_books),
                        emptyDescription = stringResource(
                            R.string.koyomi_no_library_books_description,
                        ),
                        pendingCompletedBookIds = state.bookMutations.pendingCompletedBookIds,
                        pendingFavoriteBookIds = state.bookMutations.pendingFavoriteBookIds,
                        modifier = modifier,
                    )
                    AppDestination.Favorites -> CatalogGridScreen(
                        title = stringResource(R.string.koyomi_favorite),
                        books = state.catalog.favoriteBooks,
                        collections = emptyList(),
                        navigation = navigation,
                        onAction = { action -> handleCatalogAction(action, viewModel) },
                        emptyTitle = stringResource(R.string.koyomi_no_favorite_books),
                        emptyDescription = stringResource(
                            R.string.koyomi_no_favorite_books_description,
                        ),
                        emptyActionLabel = stringResource(R.string.koyomi_browse_library),
                        onEmptyAction = { viewModel.navigate(AppDestination.Library) },
                        pendingCompletedBookIds = state.bookMutations.pendingCompletedBookIds,
                        pendingFavoriteBookIds = state.bookMutations.pendingFavoriteBookIds,
                        modifier = modifier,
                    )
                    AppDestination.Shelves -> CatalogShelfGridScreen(
                        shelves = state.catalog.shelves,
                        navigation = navigation,
                        onBack = viewModel::goBack,
                        onOpenShelf = viewModel::openShelf,
                        modifier = modifier,
                    )
                    AppDestination.ShelfDetail -> {
                        val shelf = state.catalog.shelves.firstOrNull { it.id == state.selectedShelfId }
                        if (shelf != null) {
                            CatalogGridScreen(
                                title = shelf.title,
                                subtitle = pluralStringResource(
                                    R.plurals.koyomi_book_count_lowercase,
                                    shelf.bookCount,
                                    shelf.bookCount,
                                ),
                                books = state.catalog.standaloneBooksForShelf(shelf.id),
                                collections = state.catalog.collectionsForShelf(shelf.id),
                                navigation = navigation,
                                onAction = { action -> handleCatalogAction(action, viewModel) },
                                emptyTitle = stringResource(R.string.koyomi_no_shelf_books),
                                emptyDescription = stringResource(
                                    R.string.koyomi_no_shelf_books_description,
                                ),
                                onBack = viewModel::goBack,
                                pendingCompletedBookIds = state.bookMutations.pendingCompletedBookIds,
                                pendingFavoriteBookIds = state.bookMutations.pendingFavoriteBookIds,
                                modifier = modifier,
                            )
                        } else {
                            CatalogShelfGridScreen(
                                shelves = state.catalog.shelves,
                                navigation = navigation,
                                onBack = viewModel::goBack,
                                onOpenShelf = viewModel::openShelf,
                                modifier = modifier,
                            )
                        }
                    }
                    AppDestination.CollectionDetail -> {
                        val shelf = state.catalog.shelves.firstOrNull { it.id == state.selectedShelfId }
                        val collection = state.catalog.collections.firstOrNull {
                            it.shelfId == state.selectedShelfId && it.id == state.selectedCollectionId
                        }
                        val mangaBookId = collection?.mangaBookId
                        if (shelf != null && collection != null && mangaBookId != null) {
                            LaunchedEffect(mangaBookId) { viewModel.loadSeries(mangaBookId) }
                            val content = state.bookContent.takeIf { it.bookId == mangaBookId }
                            MangaSeriesScreen(
                                shelfName = shelf.title,
                                collection = collection,
                                volumes = content?.chapters.orEmpty(),
                                isLoading = content == null || content.isLoading,
                                error = content?.error,
                                isMutationPending = content?.isMutationPending == true,
                                navigation = navigation,
                                onBack = viewModel::goBack,
                                onRetry = viewModel::retryBookContent,
                                onSelectVolume = { volumeId -> viewModel.openVolume(mangaBookId, volumeId) },
                                onSetCompleted = viewModel::updateMangaVolumeCompletion,
                                modifier = modifier,
                            )
                        } else if (shelf != null && collection != null) {
                            CatalogGridScreen(
                                title = collection.title,
                                subtitle = stringResource(
                                    R.string.koyomi_collection_subtitle,
                                    shelf.title,
                                    pluralStringResource(
                                        R.plurals.koyomi_book_count_lowercase,
                                        collection.bookCount,
                                        collection.bookCount,
                                    ),
                                ),
                                books = state.catalog.booksForCollection(shelf.id, collection.id),
                                seriesTitle = collection.title,
                                collections = emptyList(),
                                navigation = navigation,
                                onAction = { action -> handleCatalogAction(action, viewModel) },
                                emptyTitle = stringResource(R.string.koyomi_no_collection_books),
                                emptyDescription = stringResource(
                                    R.string.koyomi_no_collection_books_description,
                                ),
                                onBack = viewModel::goBack,
                                pendingCompletedBookIds = state.bookMutations.pendingCompletedBookIds,
                                pendingFavoriteBookIds = state.bookMutations.pendingFavoriteBookIds,
                                modifier = modifier,
                            )
                        } else {
                            CatalogShelfGridScreen(
                                shelves = state.catalog.shelves,
                                navigation = navigation,
                                onBack = viewModel::goBack,
                                onOpenShelf = viewModel::openShelf,
                                modifier = modifier,
                            )
                        }
                    }
                    AppDestination.BookDetail -> {
                        val book = state.catalog.books
                            .firstOrNull { book -> book.id == state.selectedBookId }
                            ?: state.selectedBookSnapshot
                        if (book != null) {
                            val content = state.bookContent.takeIf { it.bookId == book.id }
                            BookDetailScreen(
                                seriesTransition = seriesTransition,
                                book = book,
                                chapters = content?.chapters.orEmpty(),
                                currentVolumeId = content?.currentVolumeId,
                                selectedVolumeId = content?.selectedVolumeId,
                                onSelectVolume = viewModel::selectVolume,
                                currentPageIndex = content?.currentPageIndex,
                                entries = content?.navigation,
                                series = content?.series.orEmpty().filter { member ->
                                    state.catalog.books.any { it.id == member.id }
                                },
                                onSelectEntry = viewModel::openEntry,
                                onSelectBook = viewModel::openBook,
                                isContentLoading = content == null || content.isLoading,
                                isContentMutationPending = content?.isMutationPending == true,
                                contentError = content?.error,
                                navigation = navigation,
                                onBack = viewModel::goBack,
                                onRetryContent = viewModel::retryBookContent,
                                onSelectContent = viewModel::openReader,
                                onSetContentCompleted = viewModel::updateMangaVolumeCompletion,
                                onToggleCompleted = { viewModel.toggleCompleted(book.id) },
                                onToggleFavorite = { viewModel.toggleFavorite(book.id) },
                                isCompletedPending = book.id in
                                    state.bookMutations.pendingCompletedBookIds,
                                isFavoritePending = book.id in
                                    state.bookMutations.pendingFavoriteBookIds,
                                onStartReading = { viewModel.openReader() },
                                modifier = modifier,
                            )
                        } else {
                            CatalogGridScreen(
                                title = stringResource(R.string.koyomi_library),
                                books = state.catalog.libraryBooks,
                                collections = state.catalog.libraryCollections,
                                navigation = navigation,
                                onAction = { action -> handleCatalogAction(action, viewModel) },
                                emptyTitle = stringResource(R.string.koyomi_no_library_books),
                                emptyDescription = stringResource(
                                    R.string.koyomi_no_library_books_description,
                                ),
                                pendingCompletedBookIds = state.bookMutations.pendingCompletedBookIds,
                                pendingFavoriteBookIds = state.bookMutations.pendingFavoriteBookIds,
                                modifier = modifier,
                            )
                        }
                    }
                    AppDestination.EpubReader -> EpubReaderDestination(
                        state = state,
                        viewModel = viewModel,
                        onChromeVisibilityChanged = { readerChromeVisible = it },
                        modifier = modifier,
                    )
                    AppDestination.MangaReader -> MangaReaderDestination(
                        state = state,
                        viewModel = viewModel,
                        onChromeVisibilityChanged = { readerChromeVisible = it },
                        modifier = modifier,
                    )
                    AppDestination.Settings -> SettingsDestination(
                        state = state,
                        navigation = navigation,
                        viewModel = viewModel,
                        modifier = modifier,
                    )
                }
            }
            if (state.search.isOpen) {
                CatalogMobileSearchOverlay(
                    query = state.search.query,
                    results = state.search.results,
                    isLoading = state.search.isLoading,
                    error = state.search.error,
                    onQueryChange = viewModel::updateSearchQuery,
                    onClose = viewModel::closeSearch,
                    onOpenBook = openSearchResult,
                    modifier = modifier,
                )
            }
            if (isReaderDestination && state.reader.remoteProgressSuggestion != null) {
                ReaderProgressUpdateNotice(
                    progress = state.reader.remoteProgressSuggestion,
                    onJump = viewModel.readerActions::acceptRemoteProgress,
                    onKeepHere = viewModel.readerActions::keepLocalProgress,
                    modifier = Modifier.align(Alignment.TopCenter),
                )
            } else {
                AppStatusNotice(
                    notice = state.notice,
                    onRetry = viewModel::retrySync,
                    onDismiss = viewModel::dismissNotice,
                    modifier = Modifier.align(Alignment.TopCenter),
                )
            }
        }
    }
}

internal data class ReaderSystemBarsVisibility(
    val statusBarVisible: Boolean,
    val navigationBarVisible: Boolean,
)

internal fun readerSystemBarsVisibility(
    isReaderDestination: Boolean,
    chromeVisible: Boolean,
): ReaderSystemBarsVisibility = if (isReaderDestination) {
    ReaderSystemBarsVisibility(
        statusBarVisible = chromeVisible,
        navigationBarVisible = false,
    )
} else {
    ReaderSystemBarsVisibility(
        statusBarVisible = true,
        navigationBarVisible = true,
    )
}

private fun AppUiState.destinationStateKey(): String = when (destination) {
    AppDestination.ShelfDetail -> "$destination:$selectedShelfId"
    AppDestination.CollectionDetail -> "$destination:$selectedShelfId:$selectedCollectionId"
    AppDestination.BookDetail,
    AppDestination.EpubReader,
    AppDestination.MangaReader,
    -> "$destination:$selectedBookId"
    else -> destination.name
}

private fun appNavigation(
    destination: AppDestination,
    viewModel: KoyomiAppViewModel,
    desktopSearch: @Composable () -> Unit,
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
    onSearch = viewModel::openSearch,
    onSettings = { viewModel.openSettings(SettingsPanel.Theme) },
    onProfile = { viewModel.openSettings(SettingsPanel.User) },
    desktopSearch = desktopSearch,
)

private fun handleHomeAction(
    action: HomeAction,
    viewModel: KoyomiAppViewModel,
) {
    when (action) {
        HomeAction.OpenFavorites -> viewModel.navigate(AppDestination.Favorites)
        HomeAction.OpenHome -> viewModel.navigate(AppDestination.Home)
        HomeAction.OpenLibrary -> viewModel.navigate(AppDestination.Library)
        HomeAction.ViewAllShelves -> viewModel.openShelves()
        is HomeAction.OpenShelf -> viewModel.openShelf(action.shelfId)
        HomeAction.OpenProfile -> viewModel.openSettings(SettingsPanel.User)
        HomeAction.OpenSettings -> viewModel.openSettings(SettingsPanel.Theme)
        HomeAction.OpenSearch -> viewModel.openSearch()
        is HomeAction.ContinueReading -> viewModel.continueReading(action.bookId)
        is HomeAction.OpenBook -> viewModel.openBook(action.bookId)
        is HomeAction.ToggleCompleted -> viewModel.toggleCompleted(action.bookId)
        is HomeAction.ToggleFavorite -> viewModel.toggleFavorite(action.bookId)
    }
}

private fun handleCatalogAction(
    action: CatalogAction,
    viewModel: KoyomiAppViewModel,
) {
    when (action) {
        is CatalogAction.OpenBook -> viewModel.openBook(action.bookId)
        is CatalogAction.OpenCollection -> viewModel.openCollection(action.shelfId, action.collectionId)
        is CatalogAction.SetCompleted -> viewModel.setCompleted(action.bookIds, action.completed)
        is CatalogAction.SetFavorite -> viewModel.setFavorite(action.bookIds, action.favorite)
        is CatalogAction.ToggleCompleted -> viewModel.toggleCompleted(action.bookId)
        is CatalogAction.ToggleFavorite -> viewModel.toggleFavorite(action.bookId)
    }
}
