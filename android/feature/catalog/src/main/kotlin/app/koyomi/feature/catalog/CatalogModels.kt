package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.VolumeInfo
import app.koyomi.core.designsystem.KoyomiCoverPalette
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

enum class CatalogBookType {
    Epub,
    Manga,
}

data class CatalogBook(
    val id: String,
    val shelfId: String,
    val title: String,
    val author: String,
    val subtitle: String,
    val description: String,
    val type: CatalogBookType,
    val coverUrl: String,
    val coverThumbnailUrl: String,
    val coverPalette: KoyomiCoverPalette,
    val isCompleted: Boolean,
    val isFavorite: Boolean,
    val isStandalone: Boolean,
    val progress: Int?,
    val lastRead: String,
    val volume: VolumeInfo? = null,
) {
    val listCoverUrl: String
        get() = coverThumbnailUrl.ifBlank { coverUrl }

    val hasReadingProgress: Boolean
        get() = (progress ?: 0) > 0
}

data class CatalogChapter(
    val id: String,
    val title: String,
    val majorTitle: String?,
    val order: Int,
    val pageCount: Int?,
    val coverThumbnailUrl: String,
    val isCompleted: Boolean,
    val entries: List<CatalogEntry> = emptyList(),
    val bookTitle: String? = null,
    val author: String? = null,
    val description: String? = null,
    val volume: VolumeInfo? = null,
)

data class CatalogEntry(
    val chapterId: String,
    val title: String,
    val index: Int,
    val side: String? = null,
)

data class SeriesBook(
    val id: String,
    val title: String,
    val coverThumbnailUrl: String,
    val volume: VolumeInfo? = null,
)

data class CatalogCollection(
    val id: String,
    val shelfId: String,
    val title: String,
    val bookCount: Int,
    val bookIds: List<String>,
    val coverUrls: List<String>,
    val palettes: List<KoyomiCoverPalette>,
    val sourceType: String,
) {
    val mangaBookId: String?
        get() = bookIds.singleOrNull()?.takeIf { id == "manga:$it" }
}

data class CatalogShelf(
    val id: String,
    val title: String,
    val bookType: String,
    val bookCount: Int,
    val coverUrls: List<String>,
    val palettes: List<KoyomiCoverPalette>,
)

data class CatalogUiState(
    val books: List<CatalogBook>,
    val collections: List<CatalogCollection>,
    val shelves: List<CatalogShelf> = emptyList(),
) {
    val favoriteBooks: List<CatalogBook>
        get() = books.filter(CatalogBook::isFavorite).sortedByCatalogTitle()

    val libraryBooks: List<CatalogBook>
        get() = books.filter(CatalogBook::isStandalone).sortedByCatalogTitle()

    val libraryCollections: List<CatalogCollection>
        get() = collections.sortedByCatalogIdentity()

    fun booksForCollection(shelfId: String, collectionId: String): List<CatalogBook> {
        val bookIds = collections
            .firstOrNull { it.shelfId == shelfId && it.id == collectionId }
            ?.bookIds
            .orEmpty()
        val booksById = books
            .filter { it.shelfId == shelfId }
            .associateBy(CatalogBook::id)
        return bookIds.mapNotNull(booksById::get)
    }

    fun collectionsForShelf(shelfId: String): List<CatalogCollection> =
        collections.filter { it.shelfId == shelfId }.sortedByCatalogIdentity()

    fun standaloneBooksForShelf(shelfId: String): List<CatalogBook> =
        libraryBooks.filter { it.shelfId == shelfId }.sortedByCatalogTitle()
}

sealed interface CatalogAction {
    data class OpenBook(val bookId: String) : CatalogAction
    data class OpenCollection(val shelfId: String, val collectionId: String) : CatalogAction
    data class SetCompleted(val bookIds: List<String>, val completed: Boolean) : CatalogAction
    data class SetFavorite(val bookIds: List<String>, val favorite: Boolean) : CatalogAction
    data class ToggleCompleted(val bookId: String) : CatalogAction
    data class ToggleFavorite(val bookId: String) : CatalogAction
}

internal fun catalogGridColumnCount(availableWidth: Dp): Int = when {
    availableWidth >= 1024.dp -> 5
    availableWidth >= 768.dp -> 3
    else -> 2
}
