package app.koyomi.android

import app.koyomi.core.designsystem.KoyomiCoverPalette
import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.catalog.CatalogChapter
import app.koyomi.feature.catalog.CatalogCollection
import app.koyomi.feature.catalog.CatalogShelf
import app.koyomi.feature.catalog.CatalogUiState
import app.koyomi.feature.home.HomeReadingBook
import app.koyomi.feature.home.HomeRecentBook
import app.koyomi.feature.home.HomeShelf
import app.koyomi.feature.home.HomeUiState
import app.koyomi.shared.catalog.LocalBook
import app.koyomi.shared.catalog.LocalCatalog
import app.koyomi.shared.network.KoyomiApiException
import app.koyomi.shared.network.ReaderChapterDto
import java.net.URLDecoder
import java.security.MessageDigest

internal fun LocalCatalog.toCatalogUiState() = CatalogUiState(
    books = books.map(LocalBook::toCatalogBook),
    collections = collections.map { collection ->
        CatalogCollection(
            id = collection.id,
            shelfId = collection.shelfId,
            title = collection.name,
            bookCount = collection.bookCount,
            bookIds = collection.bookIds,
            coverUrls = collection.coverUrls,
            palettes = collection.coverUrls.ifEmpty { listOf(collection.id) }
                .map(String::toCoverPalette),
            sourceType = collection.sourceType,
        )
    },
    shelves = shelves.map { shelf ->
        val shelfBooks = books.filter { it.shelfId == shelf.id }
        CatalogShelf(
            id = shelf.id,
            title = shelf.name,
            bookType = shelf.bookType,
            bookCount = shelf.bookCount,
            coverUrls = shelfBooks.take(4).map(LocalBook::listCoverUrl),
            palettes = shelfBooks.take(4).map { it.title.toCoverPalette() },
        )
    },
)

internal fun LocalCatalog.toHomeUiState(): HomeUiState {
    val booksByShelf = books.groupBy(LocalBook::shelfId)
    val reading = buildList {
        currentlyReading?.let(::add)
        addAll(recentlyReading)
    }.distinctBy(LocalBook::id)

    return HomeUiState(
        shelves = shelves.map { shelf ->
            HomeShelf(
                id = shelf.id,
                name = shelf.name,
                bookCount = shelf.bookCount,
                coverUrls = booksByShelf[shelf.id].orEmpty().take(4).map(LocalBook::listCoverUrl),
                covers = booksByShelf[shelf.id].orEmpty().take(4).map {
                    it.title.toCoverPalette()
                },
            )
        },
        readingBooks = reading.map { book ->
            HomeReadingBook(
                id = book.id,
                title = book.title,
                author = book.author,
                chapter = book.chapter.ifBlank { "Continue reading" },
                lastRead = book.lastRead.ifBlank { "Recently" },
                progress = book.progress ?: 0,
                coverUrl = book.listCoverUrl,
                coverPalette = book.title.toCoverPalette(),
                isCompleted = book.isCompleted,
            )
        },
        recentlyAdded = recentlyAdded.map { book ->
            HomeRecentBook(
                id = book.id,
                title = book.title,
                author = book.author,
                added = book.added.ifBlank { "Recently" },
                coverUrl = book.listCoverUrl,
                coverPalette = book.title.toCoverPalette(),
            )
        },
    )
}

internal fun LocalBook.toCatalogBook() = CatalogBook(
    id = id,
    shelfId = shelfId,
    title = title,
    author = author,
    subtitle = chapter.ifBlank {
        if (bookType == "Manga") "Manga" else "EPUB"
    },
    description = description.ifBlank { "No description available." },
    type = if (bookType == "Manga") CatalogBookType.Manga else CatalogBookType.Epub,
    coverUrl = coverUrl,
    coverThumbnailUrl = coverThumbnailUrl,
    coverPalette = title.toCoverPalette(),
    isCompleted = isCompleted,
    isFavorite = isFavorite,
    isStandalone = isStandalone,
    progress = progress,
    lastRead = lastRead,
)

internal fun ReaderChapterDto.toCatalogChapter() = CatalogChapter(
    id = id,
    title = title,
    majorTitle = majorTitle,
    order = order,
    pageCount = pageCount,
    coverThumbnailUrl = coverThumbnail.orEmpty(),
    isCompleted = isCompleted,
)

internal fun Throwable.userMessage(fallback: String): String =
    (this as? KoyomiApiException)?.message?.takeIf(String::isNotBlank) ?: fallback

internal fun profileId(baseUrl: String): String =
    MessageDigest.getInstance("SHA-256")
        .digest(baseUrl.encodeToByteArray())
        .take(16)
        .joinToString("") { "%02x".format(it) }

internal fun readQueryParameter(uri: String, name: String): String? {
    val query = uri.substringAfter('?', missingDelimiterValue = "")
    return query.split('&')
        .mapNotNull { part ->
            val key = part.substringBefore('=')
            val value = part.substringAfter('=', missingDelimiterValue = "")
            if (key == name) URLDecoder.decode(value, Charsets.UTF_8.name()) else null
        }
        .firstOrNull()
}

private fun String.toCoverPalette(): KoyomiCoverPalette {
    val palettes = KoyomiCoverPalette.entries
    return palettes[hashCode().and(Int.MAX_VALUE) % palettes.size]
}

private val LocalBook.listCoverUrl: String
    get() = coverThumbnailUrl.ifBlank { coverUrl }
