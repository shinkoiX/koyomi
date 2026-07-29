package app.koyomi.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.Composable
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiCoverPalette
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.core.designsystem.KoyomiTopLevelDestination
import app.koyomi.feature.catalog.BookDetailScreen
import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.catalog.CatalogChapter
import app.koyomi.feature.catalog.CatalogCollection
import app.koyomi.feature.catalog.CatalogGridScreen
import app.koyomi.feature.home.HomeReadingBook
import app.koyomi.feature.home.HomeRecentBook
import app.koyomi.feature.home.HomeScreen
import app.koyomi.feature.home.HomeShelf
import app.koyomi.feature.home.HomeUiState
import app.koyomi.feature.settings.SettingsFixtures
import app.koyomi.feature.settings.SettingsScreen

class VisualContractActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val readerFixtures = loadVisualReaderFixtures()
        setContent {
            KoyomiTheme {
                VisualContractScenario(
                    scenario = intent.getStringExtra("scenario").orEmpty(),
                    readerFixtures = readerFixtures,
                )
            }
        }
    }
}

@Composable
private fun VisualContractScenario(
    scenario: String,
    readerFixtures: VisualReaderFixtures,
) {
    when (scenario) {
        ReaderVisualEpubScenario -> VisualEpubReaderScenario(
            fixture = readerFixtures.epub,
            context = androidx.compose.ui.platform.LocalContext.current,
        )
        ReaderVisualMangaScenario -> VisualMangaReaderScenario(
            fixture = readerFixtures.manga,
            context = androidx.compose.ui.platform.LocalContext.current,
        )
        "home-populated" -> HomeScreen(
            state = visualHomeState,
            navigation = visualNavigation(KoyomiTopLevelDestination.Home),
            onAction = {},
        )
        "library-populated" -> CatalogGridScreen(
            title = "Library",
            books = visualBooks,
            collections = visualCollections,
            navigation = visualNavigation(KoyomiTopLevelDestination.Library),
            onAction = {},
        )
        "library-empty" -> CatalogGridScreen(
            title = "Library",
            books = emptyList(),
            collections = emptyList(),
            navigation = visualNavigation(KoyomiTopLevelDestination.Library),
            onAction = {},
        )
        "book-detail" -> BookDetailScreen(
            book = visualBooks.first(),
            chapters = visualChapters,
            isContentLoading = false,
            isContentMutationPending = false,
            contentError = null,
            navigation = visualNavigation(null),
            onBack = {},
            onRetryContent = {},
            onSelectContent = {},
            onSetContentCompleted = { _, _, _ -> },
            onToggleCompleted = {},
            onToggleFavorite = {},
            isCompletedPending = false,
            isFavoritePending = false,
            onStartReading = {},
        )
        "settings-theme" -> SettingsScreen(
            state = SettingsFixtures.default,
            navigation = visualNavigation(null),
            onAction = {},
        )
        else -> ConnectionScreen(
            state = ConnectionUiState(
                stage = ConnectionStage.Login,
                authMode = "password",
            ),
            username = "",
            password = "",
            onServerAddressChange = {},
            onAllowSelfSignedChange = {},
            onUsernameChange = {},
            onPasswordChange = {},
            onConnect = {},
            onConfirmSecurityWarning = {},
            onDismissSecurityWarning = {},
            onLogin = {},
            onOpenOidc = {},
            onBrowseOffline = {},
        )
    }
}

private fun visualNavigation(
    selected: KoyomiTopLevelDestination?,
) = KoyomiAppNavigation(
    selected = selected,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)

private val visualBooks = listOf(
    visualBook(
        id = "fixture-novel",
        title = "The Moonlit Archive",
        author = "Mina Aoki",
        palette = KoyomiCoverPalette.Indigo,
        isFavorite = true,
        progress = 42,
    ),
    visualBook(
        id = "quiet-alchemist",
        title = "A Quiet Alchemist",
        author = "Ren Ishikawa",
        palette = KoyomiCoverPalette.Forest,
    ),
    visualBook(
        id = "garden-after-rain",
        title = "The Garden After Rain",
        author = "Aya Mori",
        palette = KoyomiCoverPalette.Rose,
    ),
    visualBook(
        id = "paper-constellations",
        title = "Paper Constellations",
        author = "Haruto Seki",
        palette = KoyomiCoverPalette.Ochre,
        isCompleted = true,
    ),
    visualBook(
        id = "tea-house",
        title = "The Tea House at the Edge of Summer",
        author = "Noa Fujimoto",
        palette = KoyomiCoverPalette.Walnut,
    ),
    visualBook(
        id = "glass-harbor",
        title = "Glass Harbor",
        author = "Emi Watanabe",
        palette = KoyomiCoverPalette.Slate,
    ),
)

private val visualCollections = listOf(
    CatalogCollection(
        id = "light-novels",
        shelfId = "fixture-shelf",
        title = "Light Novels",
        bookCount = 3,
        bookIds = visualBooks.take(3).map(CatalogBook::id),
        coverUrls = emptyList(),
        palettes = listOf(KoyomiCoverPalette.Clay),
        sourceType = "upload",
    ),
    CatalogCollection(
        id = "literature",
        shelfId = "fixture-shelf",
        title = "Literature",
        bookCount = 3,
        bookIds = visualBooks.takeLast(3).map(CatalogBook::id),
        coverUrls = emptyList(),
        palettes = listOf(KoyomiCoverPalette.Slate),
        sourceType = "upload",
    ),
)

private val visualHomeState = HomeUiState(
    shelves = listOf(
        HomeShelf(
            id = "fixture-shelf",
            name = "Personal Library",
            bookCount = visualBooks.size,
            coverUrls = emptyList(),
            covers = listOf(KoyomiCoverPalette.Indigo),
        ),
        HomeShelf(
            id = "manga",
            name = "Manga",
            bookCount = 12,
            coverUrls = emptyList(),
            covers = listOf(KoyomiCoverPalette.Rose),
        ),
    ),
    readingBooks = visualBooks.take(3).mapIndexed { index, book ->
        HomeReadingBook(
            id = book.id,
            title = book.title,
            author = book.author,
            chapter = "Chapter ${index + 8}",
            lastRead = if (index == 0) "12 minutes ago" else "Yesterday",
            progress = book.progress ?: (index + 1) * 18,
            coverUrl = "",
            coverPalette = book.coverPalette,
            isCompleted = book.isCompleted,
            isFavorite = book.isFavorite,
            isManga = false,
        )
    },
    recentlyAdded = visualBooks.takeLast(4).mapIndexed { index, book ->
        HomeRecentBook(
            id = book.id,
            title = book.title,
            author = book.author,
            added = if (index == 0) "Today" else "$index days ago",
            coverUrl = "",
            coverPalette = book.coverPalette,
        )
    },
)

private val visualChapters = listOf(
    CatalogChapter("chapter-1", "Arrival", "Part One", 0, 18, "", false),
    CatalogChapter("chapter-2", "The Hidden Room", "Part One", 1, 24, "", false),
    CatalogChapter("chapter-3", "Paper Bridges", "Part Two", 2, 20, "", false),
)

private fun visualBook(
    id: String,
    title: String,
    author: String,
    palette: KoyomiCoverPalette,
    isCompleted: Boolean = false,
    isFavorite: Boolean = false,
    progress: Int? = null,
) = CatalogBook(
    id = id,
    shelfId = "fixture-shelf",
    title = title,
    author = author,
    subtitle = "",
    description = "A carefully collected story about memory, place, and the quiet choices that shape a life.",
    type = CatalogBookType.Epub,
    coverUrl = "",
    coverThumbnailUrl = "",
    coverPalette = palette,
    isCompleted = isCompleted,
    isFavorite = isFavorite,
    isStandalone = true,
    progress = progress,
    lastRead = if (progress == null) "" else "Today",
)
