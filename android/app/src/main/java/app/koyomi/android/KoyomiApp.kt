package app.koyomi.android

import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Arrangement
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.LocalKoyomiCoverImageLoader
import app.koyomi.core.designsystem.KoyomiTopLevelDestination
import app.koyomi.feature.catalog.BookDetailScreen
import app.koyomi.feature.catalog.CatalogAction
import app.koyomi.feature.catalog.CatalogDesktopSearch
import app.koyomi.feature.catalog.CatalogGridScreen
import app.koyomi.feature.catalog.CatalogMobileSearchOverlay
import app.koyomi.feature.catalog.CatalogShelfGridScreen
import app.koyomi.feature.home.HomeAction
import app.koyomi.feature.home.HomeScreen
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.epub.EpubPublication
import app.koyomi.feature.reader.manga.MangaReaderRoute
import app.koyomi.feature.reader.manga.MangaPublication
import app.koyomi.feature.settings.SettingsScreen
import app.koyomi.feature.settings.SettingsPanel
import app.koyomi.shared.navigation.AppDestination
import app.koyomi.shared.reader.MangaPage

@Composable
fun KoyomiApp(
    authCallbackUri: String? = null,
    onAuthCallbackConsumed: () -> Unit = {},
    modifier: Modifier = Modifier,
    viewModel: KoyomiAppViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val username by viewModel.username.collectAsStateWithLifecycle()
    val password by viewModel.password.collectAsStateWithLifecycle()
    val context = LocalContext.current

    LaunchedEffect(authCallbackUri) {
        authCallbackUri?.let {
            viewModel.handleOidcCallback(it)
            onAuthCallbackConsumed()
        }
    }

    LaunchedEffect(state.connection.externalAuthUrl) {
        state.connection.externalAuthUrl?.let { url ->
            context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)))
            viewModel.consumeExternalAuthUrl()
        }
    }

    LifecycleResumeEffect(state.connection.stage) {
        if (state.connection.stage == ConnectionStage.Ready) {
            viewModel.refreshCatalog()
            viewModel.startForegroundUpdates()
        }
        onPauseOrDispose {
            viewModel.flushReaderProgress()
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
                viewModel.oidcLoginUrl()?.let { url ->
                    context.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url)))
                }
            },
            onBrowseOffline = viewModel::browseOffline,
            modifier = modifier,
        )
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
                        if (shelf != null && collection != null) {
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
                                book = book,
                                chapters = content?.chapters.orEmpty(),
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
                    AppDestination.EpubReader -> {
                        val reader = state.reader.epubReader
                        if (reader != null) {
                            EpubReaderRoute(
                                onBack = viewModel::goBack,
                                publication = EpubPublication(
                                    bookId = reader.bookId,
                                    title = reader.title,
                                    author = reader.author,
                                    chapters = reader.chapters.map { it.toReaderContentItem() },
                                    selectedChapterId = reader.selectedChapterId,
                                    chapterTitle = reader.selectedChapterTitle,
                                    contentRevision = reader.contentRevision,
                                    paragraphs = reader.chapterParagraphs,
                                    restoredPosition = state.reader.restoredPosition,
                                    targetFragment = state.reader.request?.fragment,
                                ),
                                onPositionChanged = viewModel::updateReaderProgress,
                                onNavigateToChapter = viewModel::navigateToReaderChapter,
                                onTargetFragmentConsumed = viewModel::consumeReaderTargetFragment,
                                loadResource = viewModel::loadReaderResource,
                                modifier = modifier,
                            )
                        } else {
                            ReaderLoadingState(
                                loading = state.reader.isLoading,
                                error = state.reader.error,
                                onRetry = viewModel::retryReader,
                                onBack = viewModel::goBack,
                                modifier = modifier,
                            )
                        }
                    }
                    AppDestination.MangaReader -> {
                        val reader = state.reader.mangaReader
                        if (reader != null) {
                            MangaReaderRoute(
                                onBack = viewModel::goBack,
                                publication = MangaPublication(
                                    bookId = reader.bookId,
                                    title = reader.title,
                                    author = reader.author,
                                    contentRevision = reader.contentRevision,
                                    pages = reader.pages.map { page ->
                                        MangaPage(
                                            index = page.index,
                                            label = if (page.index == 0) {
                                                reader.selectedVolumeTitle
                                            } else {
                                                "${reader.selectedVolumeTitle} · ${page.index + 1}"
                                            },
                                            aspectRatio = page.width.toFloat() / page.height,
                                            sourcePageIndexes = page.sourcePageIndexes,
                                            pixelWidth = page.width,
                                            pixelHeight = page.height,
                                        )
                                    },
                                    volumes = reader.volumes.map { it.toReaderContentItem() },
                                    selectedVolumeId = reader.selectedVolumeId,
                                    selectedVolumeTitle = reader.selectedVolumeTitle,
                                    restoredPosition = state.reader.restoredPosition,
                                ),
                                pageImages = state.reader.mangaPageImages,
                                loadingPageIndexes = state.reader.loadingMangaPageIndexes,
                                pageErrors = state.reader.mangaPageErrors,
                                onRequestPage = viewModel::loadMangaPage,
                                onRetryPage = viewModel::retryMangaPage,
                                onPositionChanged = viewModel::updateReaderProgress,
                                onReaderOptionsChanged = viewModel::updateMangaReaderOptions,
                                modifier = modifier,
                            )
                        } else {
                            ReaderLoadingState(
                                loading = state.reader.isLoading,
                                error = state.reader.error,
                                onRetry = viewModel::retryReader,
                                onBack = viewModel::goBack,
                                modifier = modifier,
                            )
                        }
                    }
                    AppDestination.Settings -> SettingsScreen(
                        state = state.settings,
                        navigation = navigation,
                        onAction = viewModel::updateSettings,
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
            AppStatusNotice(
                notice = state.notice,
                onRetry = viewModel::retrySync,
                onDismiss = viewModel::dismissNotice,
                modifier = Modifier.align(Alignment.TopCenter),
            )
        }
    }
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

@Composable
private fun ReaderLoadingState(
    loading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (loading) {
                CircularProgressIndicator()
                Text(stringResource(R.string.koyomi_opening_latest_revision))
            } else {
                Text(error ?: stringResource(R.string.koyomi_publication_open_failed))
                androidx.compose.material3.Button(onClick = onRetry) {
                    Text(stringResource(R.string.koyomi_retry))
                }
                androidx.compose.material3.OutlinedButton(onClick = onBack) {
                    Text(stringResource(R.string.koyomi_back_to_book))
                }
            }
        }
    }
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
