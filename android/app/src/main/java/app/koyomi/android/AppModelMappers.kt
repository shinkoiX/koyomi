package app.koyomi.android

import app.koyomi.core.designsystem.KoyomiCoverPalette
import app.koyomi.core.designsystem.defaultBookCoverPalette
import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.catalog.CatalogChapter
import app.koyomi.feature.catalog.CatalogEntry
import app.koyomi.feature.catalog.SeriesBook
import app.koyomi.core.designsystem.VolumeInfo
import app.koyomi.shared.network.VolumeInfoDto
import app.koyomi.shared.network.BookChaptersDto
import app.koyomi.shared.network.NavigationEntryDto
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
        CatalogShelf(
            id = shelf.id,
            title = shelf.name,
            bookType = shelf.bookType,
            bookCount = shelf.bookCount,
            coverUrls = shelf.coverUrls,
            palettes = shelf.coverUrls.map(String::toCoverPalette),
        )
    },
)

internal fun LocalCatalog.toHomeUiState(): HomeUiState {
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
                coverUrls = shelf.coverUrls,
                covers = shelf.coverUrls.map(String::toCoverPalette),
            )
        },
        readingBooks = reading.map { book ->
            HomeReadingBook(
                id = book.id,
                title = book.title,
                volume = book.volume?.toVolumeInfo(),
                author = book.author,
                chapter = book.chapter.ifBlank { "Continue reading" },
                lastRead = book.lastRead.ifBlank { "Recently" },
                progress = book.progress ?: 0,
                coverUrl = book.listCoverUrl,
                coverPalette = book.title.toCoverPalette(),
                isCompleted = book.isCompleted,
                isFavorite = book.isFavorite,
                isManga = book.bookType == "Manga",
            )
        },
        recentlyAdded = recentlyAdded.map { book ->
            HomeRecentBook(
                id = book.id,
                title = book.title,
                volume = book.volume?.toVolumeInfo(),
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
    description = description,
    type = if (bookType == "Manga") CatalogBookType.Manga else CatalogBookType.Epub,
    coverUrl = coverUrl,
    coverThumbnailUrl = coverThumbnailUrl,
    coverPalette = title.toCoverPalette(),
    isCompleted = isCompleted,
    isFavorite = isFavorite,
    isStandalone = isStandalone,
    progress = progress,
    lastRead = lastRead,
    volume = volume?.toVolumeInfo(),
)

internal fun ReaderChapterDto.toCatalogChapter() = CatalogChapter(
    id = id,
    title = title,
    majorTitle = majorTitle,
    order = order,
    pageCount = pageCount,
    coverThumbnailUrl = coverThumbnail.orEmpty(),
    isCompleted = isCompleted,
    entries = navigation.map { it.toCatalogEntry() },
    bookTitle = metadata?.title,
    author = metadata?.author,
    description = metadata?.description,
    volume = volume?.toVolumeInfo(),
)

private fun VolumeInfoDto.toVolumeInfo() = VolumeInfo(number, title, subtitle)

private fun NavigationEntryDto.toCatalogEntry() = CatalogEntry(chapterId, title, index, side)

internal fun BookChaptersDto.toBookContent() = BookContentUiState(
    bookId = bookId,
    chapters = chapters.map { it.toCatalogChapter() },
    currentVolumeId = currentVolumeId,
    currentPageIndex = currentPageIndex,
    navigation = navigation?.map { it.toCatalogEntry() },
    series = series.map { SeriesBook(it.id, it.title, it.coverThumbnail, it.volume?.toVolumeInfo()) },
)

internal fun Throwable.userMessage(fallback: String): String =
    (this as? KoyomiApiException)?.message?.takeIf(String::isNotBlank) ?: fallback

internal fun profileId(baseUrl: String): String =
    MessageDigest.getInstance("SHA-256")
        .digest(baseUrl.encodeToByteArray())
        .take(16)
        .joinToString("") { "%02x".format(it) }

private fun String.toCoverPalette(): KoyomiCoverPalette {
    return defaultBookCoverPalette(this)
}

private val LocalBook.listCoverUrl: String
    get() = coverThumbnailUrl.ifBlank { coverUrl }
