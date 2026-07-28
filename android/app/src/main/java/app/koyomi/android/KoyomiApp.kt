package app.koyomi.android

import android.content.Intent
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.ui.platform.LocalContext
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
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.LocalKoyomiCoverImageLoader
import app.koyomi.core.designsystem.KoyomiTopLevelDestination
import app.koyomi.feature.catalog.BookDetailScreen
import app.koyomi.feature.catalog.CatalogAction
import app.koyomi.feature.catalog.CatalogGridScreen
import app.koyomi.feature.catalog.CatalogSearchScreen
import app.koyomi.feature.home.HomeAction
import app.koyomi.feature.home.HomeScreen
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.epub.EpubPublication
import app.koyomi.feature.reader.manga.MangaReaderRoute
import app.koyomi.feature.reader.manga.MangaPublication
import app.koyomi.feature.settings.SettingsScreen
import app.koyomi.shared.navigation.AppDestination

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

    val navigation = appNavigation(state.destination, viewModel)

    CompositionLocalProvider(LocalKoyomiCoverImageLoader provides viewModel.coverImageLoader) {
        when (state.destination) {
            AppDestination.Home -> HomeScreen(
                state = state.home,
                navigation = navigation,
                onAction = { action -> handleHomeAction(action, viewModel) },
                modifier = modifier,
            )
            AppDestination.Library -> CatalogGridScreen(
                title = "Library",
                books = state.catalog.libraryBooks,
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
            AppDestination.BookDetail -> {
                val book = state.catalog.books.firstOrNull { book -> book.id == state.selectedBookId }
                if (book != null) {
                    BookDetailScreen(
                        book = book,
                        navigation = navigation,
                        onBack = viewModel::goBack,
                        onToggleCompleted = { viewModel.toggleCompleted(book.id) },
                        onToggleFavorite = { viewModel.toggleFavorite(book.id) },
                        onStartReading = viewModel::openReader,
                        modifier = modifier,
                    )
                } else {
                    CatalogGridScreen(
                        title = "Library",
                        books = state.catalog.libraryBooks,
                        collections = state.catalog.collections,
                        navigation = navigation,
                        onAction = { action -> handleCatalogAction(action, viewModel) },
                        modifier = modifier,
                    )
                }
            }
            AppDestination.EpubReader -> {
                val reader = state.epubReader
                if (reader != null) {
                    EpubReaderRoute(
                        onBack = viewModel::goBack,
                        publication = EpubPublication(
                            title = reader.title,
                            author = reader.author,
                            chapterTitle = reader.selectedChapterTitle,
                            contentRevision = reader.contentRevision,
                            paragraphs = reader.chapterParagraphs,
                        ),
                        modifier = modifier,
                    )
                } else {
                    ReaderLoadingState(state.readerLoading, state.readerError, viewModel::goBack, modifier)
                }
            }
            AppDestination.MangaReader -> {
                val reader = state.mangaReader
                if (reader != null) {
                    MangaReaderRoute(
                        onBack = viewModel::goBack,
                        publication = MangaPublication(
                            title = reader.title,
                            contentRevision = reader.contentRevision,
                            pageCount = reader.pages.size,
                        ),
                        pageImages = state.mangaPageImages,
                        onRequestPage = viewModel::loadMangaPage,
                        modifier = modifier,
                    )
                } else {
                    ReaderLoadingState(state.readerLoading, state.readerError, viewModel::goBack, modifier)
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
}

@Composable
private fun ReaderLoadingState(
    loading: Boolean,
    error: String?,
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
                Text("Opening the latest server revision…")
            } else {
                Text(error ?: "This publication could not be opened.")
                androidx.compose.material3.OutlinedButton(onClick = onBack) {
                    Text("Back to book")
                }
            }
        }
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
