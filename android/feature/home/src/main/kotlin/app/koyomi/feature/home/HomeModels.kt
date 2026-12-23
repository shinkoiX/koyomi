package app.koyomi.feature.home

import app.koyomi.core.designsystem.VolumeInfo
import app.koyomi.core.designsystem.KoyomiCoverPalette
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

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
    val isFavorite: Boolean,
    val isManga: Boolean,
    val volume: VolumeInfo? = null,
)

data class HomeRecentBook(
    val id: String,
    val title: String,
    val author: String,
    val added: String,
    val coverUrl: String,
    val coverPalette: KoyomiCoverPalette,
    val volume: VolumeInfo? = null,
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
    data class ContinueReading(val bookId: String) : HomeAction
    data class OpenBook(val bookId: String) : HomeAction
    data class OpenShelf(val shelfId: String) : HomeAction
    data class ToggleCompleted(val bookId: String) : HomeAction
    data class ToggleFavorite(val bookId: String) : HomeAction
}

internal fun homeShelfCardWidth(availableWidth: Dp): Dp = when {
    availableWidth >= 976.dp -> 192.dp
    availableWidth >= 720.dp -> 160.dp
    else -> 128.dp
}

internal fun homeReadingCardWidth(availableWidth: Dp): Dp = when {
    availableWidth >= 1232.dp -> 192.dp
    availableWidth >= 720.dp -> 176.dp
    availableWidth >= 592.dp -> 160.dp
    else -> 144.dp
}
