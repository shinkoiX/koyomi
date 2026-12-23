package app.koyomi.shared.catalog

import app.cash.sqldelight.coroutines.asFlow
import app.cash.sqldelight.coroutines.mapToList
import app.koyomi.shared.database.Catalog_book
import app.koyomi.shared.database.KoyomiDatabase
import app.koyomi.shared.network.CatalogBookDto
import app.koyomi.shared.network.LibraryCatalogDto
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

class CatalogRepository(
    private val database: KoyomiDatabase,
    private val dispatcher: CoroutineDispatcher,
) {
    fun observe(serverId: String): Flow<LocalCatalog> {
        val queries = database.catalogQueries
        return combine(
            queries.selectShelves(serverId).asFlow().mapToList(dispatcher),
            queries.selectBooks(serverId).asFlow().mapToList(dispatcher),
            queries.selectCollections(serverId).asFlow().mapToList(dispatcher),
            queries.selectSyncState(serverId).asFlow().mapToList(dispatcher),
        ) { shelves, books, collections, syncStates ->
            LocalCatalog(
                shelves = shelves.map {
                    LocalShelf(
                        id = it.id,
                        name = it.name,
                        bookType = it.book_type,
                        bookCount = it.book_count.toInt(),
                        coverUrls = Json.decodeFromString(it.cover_urls),
                    )
                },
                books = books.map(Catalog_book::toLocalBook),
                collections = collections.map {
                    LocalCollection(
                        id = it.id,
                        shelfId = it.shelf_id,
                        name = it.name,
                        bookCount = it.book_count.toInt(),
                        bookIds = Json.decodeFromString(it.book_ids),
                        coverUrls = Json.decodeFromString(it.cover_urls),
                        sourceType = it.source_type,
                    )
                },
                synchronizedAt = syncStates.singleOrNull()?.synchronized_at,
            )
        }
    }

    suspend fun replace(serverId: String, payload: LibraryCatalogDto, synchronizedAt: String) =
        withContext(dispatcher) {
            val queries = database.catalogQueries
            val currentId = payload.currentlyReading?.id
            val recentReadingOrder = payload.recentlyReading
                .mapIndexed { index, book -> book.id to index.toLong() }
                .toMap()
            val recentlyAdded = payload.recentlyAdded
                .mapIndexed { index, book -> book.id to (book.added to index.toLong()) }
                .toMap()
            val standaloneBookIds = payload.shelfStandaloneBooksByShelfId.values
                .flatten()
                .mapTo(mutableSetOf()) { it.id }
            val shelfCardsById = payload.shelfCards.associateBy { it.id }
            // Rank complete series before the offline search applies its result limit.
            val catalogOrder = payload.shelfBooksByShelfId.values.flatten()
                .sortedWith(
                    compareBy<CatalogBookDto> { (it.volume?.title ?: it.title).lowercase() }
                        .thenBy { it.volume?.number ?: Double.POSITIVE_INFINITY }
                        .thenBy { it.title.lowercase() }
                        .thenBy { it.id },
                )
                .mapIndexed { index, book -> book.id to index.toLong() }
                .toMap()

            database.transaction {
                queries.deleteCollections(serverId)
                queries.deleteBooks(serverId)
                queries.deleteShelves(serverId)

                payload.shelves.forEachIndexed { shelfIndex, shelf ->
                    val shelfBooks = payload.shelfBooksByShelfId[shelf.id].orEmpty()
                    val collectionNamesByBookId = buildMap<String, MutableList<String>> {
                        payload.shelfCollectionsByShelfId[shelf.id].orEmpty().forEach { collection ->
                            payload.shelfCollectionBookIdsByShelfId[shelf.id]
                                ?.get(collection.id)
                                .orEmpty()
                                .forEach { bookId ->
                                    getOrPut(bookId, ::mutableListOf).add(collection.name)
                                }
                        }
                    }
                    queries.insertShelf(
                        server_id = serverId,
                        id = shelf.id,
                        name = shelf.name,
                        book_type = shelf.bookType,
                        book_count = (shelfCardsById[shelf.id]?.count ?: shelfBooks.size).toLong(),
                        cover_urls = Json.encodeToString(
                            shelfCardsById[shelf.id]?.covers.orEmpty(),
                        ),
                        sort_order = shelfIndex.toLong(),
                    )

                    shelfBooks.forEach { book ->
                        val added = recentlyAdded[book.id]
                        queries.insertBook(
                            server_id = serverId,
                            id = book.id,
                            shelf_id = book.shelfId,
                            book_type = book.bookType,
                            title = book.title,
                            author = book.author,
                            description = book.description.orEmpty(),
                            publisher = book.publisher.orEmpty(),
                            language = book.language.orEmpty(),
                            published_at = book.publishedAt.orEmpty(),
                            isbn = book.isbn.orEmpty(),
                            serial_url = book.serialUrl.orEmpty(),
                            serial_started_at = book.serialStartedAt.orEmpty(),
                            serial_updated_at = book.serialUpdatedAt.orEmpty(),
                            subjects_json = Json.encodeToString(book.subjects),
                            collection_names = Json.encodeToString(
                                collectionNamesByBookId[book.id].orEmpty(),
                            ),
                            cover_url = book.cover,
                            cover_thumbnail_url = book.coverThumbnail.orEmpty(),
                            is_favorite = book.isFavorite.toSqlLong(),
                            is_completed = book.isCompleted.toSqlLong(),
                            is_standalone = (book.id in standaloneBookIds).toSqlLong(),
                            progress = book.progress?.toLong(),
                            chapter = book.chapter.orEmpty(),
                            last_read = book.lastRead.orEmpty(),
                            added = added?.first.orEmpty(),
                            is_currently_reading = (book.id == currentId).toSqlLong(),
                            recent_reading_order = recentReadingOrder[book.id],
                            recently_added_order = added?.second,
                            sort_order = catalogOrder.getValue(book.id),
                            volume_json = book.volume?.let { Json.encodeToString(it) },
                        )
                    }

                    payload.shelfCollectionsByShelfId[shelf.id].orEmpty()
                        .forEachIndexed { collectionIndex, collection ->
                            queries.insertCollection(
                                server_id = serverId,
                                id = collection.id,
                                shelf_id = shelf.id,
                                name = collection.name,
                                book_count = collection.bookCount.toLong(),
                                book_ids = Json.encodeToString(
                                    payload.shelfCollectionBookIdsByShelfId[shelf.id]
                                        ?.get(collection.id)
                                        .orEmpty(),
                                ),
                                cover_urls = Json.encodeToString(collection.covers),
                                source_type = collection.sourceType,
                                sort_order = shelfIndex * 10_000L + collectionIndex,
                            )
                        }
                }

                queries.upsertSyncState(serverId, synchronizedAt)
            }
        }

    suspend fun getBook(serverId: String, bookId: String): LocalBook? =
        withContext(dispatcher) {
            database.catalogQueries.selectBookById(serverId, bookId)
                .executeAsOneOrNull()
                ?.toLocalBook()
        }

    suspend fun search(serverId: String, query: String, limit: Int = 8): List<LocalBook> {
        val normalizedQuery = query.trim()
        if (normalizedQuery.length < 2) {
            return emptyList()
        }
        return withContext(dispatcher) {
            database.catalogQueries.searchBooks(
                server_id = serverId,
                query = normalizedQuery.escapeSqlLikePattern(),
                result_limit = limit.coerceIn(1, 20).toLong(),
            )
                .executeAsList()
                .map(Catalog_book::toLocalBook)
        }
    }
}

private fun Boolean.toSqlLong() = if (this) 1L else 0L

private fun Catalog_book.toLocalBook() = LocalBook(
    id = id,
    shelfId = shelf_id,
    bookType = book_type,
    title = title,
    author = author,
    description = description,
    publisher = publisher,
    language = language,
    publishedAt = published_at,
    isbn = isbn,
    serialUrl = serial_url,
    serialStartedAt = serial_started_at,
    serialUpdatedAt = serial_updated_at,
    subjects = Json.decodeFromString(subjects_json),
    coverUrl = cover_url,
    coverThumbnailUrl = cover_thumbnail_url,
    isFavorite = is_favorite == 1L,
    isCompleted = is_completed == 1L,
    isStandalone = is_standalone == 1L,
    progress = progress?.toInt(),
    chapter = chapter,
    lastRead = last_read,
    added = added,
    isCurrentlyReading = is_currently_reading == 1L,
    recentReadingOrder = recent_reading_order?.toInt(),
    recentlyAddedOrder = recently_added_order?.toInt(),
    volume = volume_json?.let { Json.decodeFromString(it) },
)

private fun String.escapeSqlLikePattern(): String =
    replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_")
