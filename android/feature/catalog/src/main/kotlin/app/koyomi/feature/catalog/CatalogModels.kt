package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.KoyomiCoverPalette

enum class CatalogBookType {
    Epub,
    Manga,
}

data class CatalogBook(
    val id: String,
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
) {
    val listCoverUrl: String
        get() = coverThumbnailUrl.ifBlank { coverUrl }
}

data class CatalogCollection(
    val id: String,
    val shelfId: String,
    val title: String,
    val bookCount: Int,
    val coverUrls: List<String>,
    val palettes: List<KoyomiCoverPalette>,
    val sourceType: String,
)

data class CatalogUiState(
    val books: List<CatalogBook>,
    val collections: List<CatalogCollection>,
) {
    val favoriteBooks: List<CatalogBook>
        get() = books.filter(CatalogBook::isFavorite)

    val libraryBooks: List<CatalogBook>
        get() = books.filter(CatalogBook::isStandalone)
}

sealed interface CatalogAction {
    data class OpenBook(val bookId: String) : CatalogAction
    data class OpenCollection(val collectionId: String) : CatalogAction
    data class ToggleFavorite(val bookId: String) : CatalogAction
}
