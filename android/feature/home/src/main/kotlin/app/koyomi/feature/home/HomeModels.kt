package app.koyomi.feature.home

import app.koyomi.core.designsystem.KoyomiCoverPalette

data class HomeShelf(
    val id: String,
    val name: String,
    val bookCount: Int,
    val coverUrls: List<String>,
    val covers: List<KoyomiCoverPalette>,
)

data class HomeReadingBook(
    val id: String,
    val title: String,
    val author: String,
    val chapter: String,
    val lastRead: String,
    val progress: Int,
    val coverUrl: String,
    val coverPalette: KoyomiCoverPalette,
    val isCompleted: Boolean,
)

data class HomeRecentBook(
    val id: String,
    val title: String,
    val author: String,
    val added: String,
    val coverUrl: String,
    val coverPalette: KoyomiCoverPalette,
)

data class HomeUiState(
    val shelves: List<HomeShelf>,
    val readingBooks: List<HomeReadingBook>,
    val recentlyAdded: List<HomeRecentBook>,
)

sealed interface HomeAction {
    data object OpenFavorites : HomeAction
    data object OpenHome : HomeAction
    data object OpenLibrary : HomeAction
    data object OpenProfile : HomeAction
    data object OpenSearch : HomeAction
    data object OpenSettings : HomeAction
    data object ViewAllShelves : HomeAction
    data class OpenBook(val bookId: String) : HomeAction
    data class OpenShelf(val shelfId: String) : HomeAction
}
