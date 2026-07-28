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
    val coverPalette: KoyomiCoverPalette,
    val isFavorite: Boolean,
    val progress: Int?,
)

data class CatalogCollection(
    val id: String,
    val title: String,
    val bookCount: Int,
    val palettes: List<KoyomiCoverPalette>,
)

data class CatalogUiState(
    val books: List<CatalogBook>,
    val collections: List<CatalogCollection>,
) {
    val favoriteBooks: List<CatalogBook>
        get() = books.filter(CatalogBook::isFavorite)
}

sealed interface CatalogAction {
    data class OpenBook(val bookId: String) : CatalogAction
    data class OpenCollection(val collectionId: String) : CatalogAction
    data class ToggleFavorite(val bookId: String) : CatalogAction
}
