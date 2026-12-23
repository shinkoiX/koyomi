package app.koyomi.shared.catalog

import app.koyomi.shared.network.VolumeInfoDto

data class LocalShelf(
    val id: String,
    val name: String,
    val bookType: String,
    val bookCount: Int,
    val coverUrls: List<String>,
)

data class LocalBook(
    val id: String,
    val shelfId: String,
    val bookType: String,
    val title: String,
    val author: String,
    val description: String,
    val publisher: String,
    val language: String,
    val publishedAt: String,
    val isbn: String,
    val serialUrl: String,
    val serialStartedAt: String,
    val serialUpdatedAt: String,
    val subjects: List<String>,
    val coverUrl: String,
    val coverThumbnailUrl: String,
    val isFavorite: Boolean,
    val isCompleted: Boolean,
    val isStandalone: Boolean,
    val progress: Int?,
    val chapter: String,
    val lastRead: String,
    val added: String,
    val isCurrentlyReading: Boolean,
    val recentReadingOrder: Int?,
    val recentlyAddedOrder: Int?,
    val volume: VolumeInfoDto? = null,
)

data class LocalCollection(
    val id: String,
    val shelfId: String,
    val name: String,
    val bookCount: Int,
    val bookIds: List<String>,
    val coverUrls: List<String>,
    val sourceType: String,
)

data class LocalCatalog(
    val shelves: List<LocalShelf>,
    val books: List<LocalBook>,
    val collections: List<LocalCollection>,
    val synchronizedAt: String?,
) {
    val currentlyReading: LocalBook?
        get() = books.firstOrNull(LocalBook::isCurrentlyReading)

    val recentlyReading: List<LocalBook>
        get() = books.filter { it.recentReadingOrder != null }
            .sortedBy { it.recentReadingOrder }

    val recentlyAdded: List<LocalBook>
        get() = books.filter { it.recentlyAddedOrder != null }
            .sortedBy { it.recentlyAddedOrder }
}

val EmptyLocalCatalog = LocalCatalog(
    shelves = emptyList(),
    books = emptyList(),
    collections = emptyList(),
    synchronizedAt = null,
)
