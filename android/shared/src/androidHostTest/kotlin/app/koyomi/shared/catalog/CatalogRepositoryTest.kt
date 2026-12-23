package app.koyomi.shared.catalog

import app.cash.sqldelight.driver.jdbc.sqlite.JdbcSqliteDriver
import app.koyomi.shared.database.KoyomiDatabase
import app.koyomi.shared.network.LibraryCatalogDto
import app.koyomi.shared.network.VolumeInfoDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class CatalogRepositoryTest {
    private val json = Json { ignoreUnknownKeys = true }

    @Test
    fun replacesProjectionAndSearchesOfflineMetadata() = runBlocking {
        val driver = JdbcSqliteDriver(JdbcSqliteDriver.IN_MEMORY)
        KoyomiDatabase.Schema.create(driver)
        val repository = CatalogRepository(KoyomiDatabase(driver), Dispatchers.Unconfined)
        val payload = json.decodeFromString<LibraryCatalogDto>(
            checkNotNull(javaClass.getResource("/contracts/catalog.json")).readText(),
        )
        val secondShelf = payload.shelves.single().copy(id = "shelf-2", name = "Comics")
        val payloadWithRepeatedCollectionId = payload.copy(
            shelves = payload.shelves + secondShelf,
            shelfBooksByShelfId = payload.shelfBooksByShelfId + ("shelf-2" to emptyList()),
            shelfCollectionBookIdsByShelfId = payload.shelfCollectionBookIdsByShelfId + (
                "shelf-2" to payload.shelfCollectionBookIdsByShelfId.getValue("shelf-1")
            ),
            shelfCollectionsByShelfId = payload.shelfCollectionsByShelfId + (
                "shelf-2" to payload.shelfCollectionsByShelfId.getValue("shelf-1")
            ),
        )

        repository.replace(
            "server-1",
            payloadWithRepeatedCollectionId,
            "2026-07-28T08:00:00.000Z",
        )

        val catalog = repository.observe("server-1").first()
        assertEquals("Contract Book", catalog.books.single().title)
        assertEquals(42, catalog.books.single().progress)
        assertTrue(catalog.books.single().isCurrentlyReading)
        assertFalse(catalog.books.single().isStandalone)
        assertEquals("/covers/book-1.webp", catalog.books.single().coverUrl)
        assertEquals(5, catalog.shelves.first().coverUrls.size)
        assertEquals("", catalog.books.single().coverThumbnailUrl)
        assertEquals("Contract Press", catalog.books.single().publisher)
        assertEquals(listOf("Fantasy", "Archive"), catalog.books.single().subjects)
        assertEquals(2, catalog.collections.size)
        assertEquals(setOf("shelf-1", "shelf-2"), catalog.collections.map { it.shelfId }.toSet())
        assertTrue(catalog.collections.all { it.sourceType == "upload" })
        assertTrue(catalog.collections.all { it.bookIds == listOf("book-1") })
        assertEquals("Contract Book", repository.search("server-1", "searchable").single().title)
        assertEquals("Contract Book", repository.search("server-1", "9780000000001").single().title)
        assertEquals("Contract Book", repository.search("server-1", "fantasy").single().title)
        assertEquals("Contract Book", repository.search("server-1", "press").single().title)
        assertEquals("Contract Book", repository.search("server-1", "library").single().title)
        assertEquals("Contract Book", repository.search("server-1", "series").single().title)
        assertEquals("Contract Book", repository.getBook("server-1", "book-1")?.title)
        assertEquals(null, repository.getBook("server-1", "missing"))
        assertTrue(repository.search("server-1", "c").isEmpty())
        assertTrue(repository.search("server-1", "%%").isEmpty())

        val info = VolumeInfoDto(number = 0.5, title = "Contract Book", subtitle = "Prelude")
        val firstPercent = payload.shelfBooksByShelfId.getValue("shelf-1").single().copy(progress = 1, volume = info)
        repository.replace(
            "server-1",
            payload.copy(shelfBooksByShelfId = mapOf("shelf-1" to listOf(firstPercent))),
            "2026-07-28T08:01:00.000Z",
        )
        assertEquals(1, repository.observe("server-1").first().currentlyReading?.progress)
        assertEquals(info, repository.search("server-1", "contract").single().volume)
        val volumes = listOf(10.0, 1.5, 0.5, 1.0, 0.0).map { number ->
            firstPercent.copy(id = "part-$number", title = "Contract Book #$number", volume = info.copy(number = number))
        }
        repository.replace(
            "server-1",
            payload.copy(shelfBooksByShelfId = mapOf("shelf-1" to volumes)),
            "2026-07-28T08:02:00.000Z",
        )
        assertEquals(
            listOf(0.0, 0.5, 1.0, 1.5),
            repository.search("server-1", "contract", 4).map { it.volume?.number },
        )
        driver.close()
    }

    @Test
    fun ranksAndLimitsOfflineSearchLikeTheWebCatalog() = runBlocking {
        val driver = JdbcSqliteDriver(JdbcSqliteDriver.IN_MEMORY)
        KoyomiDatabase.Schema.create(driver)
        val repository = CatalogRepository(KoyomiDatabase(driver), Dispatchers.Unconfined)
        val payload = json.decodeFromString<LibraryCatalogDto>(
            checkNotNull(javaClass.getResource("/contracts/catalog.json")).readText(),
        )
        val referenceBook = payload.shelfBooksByShelfId.getValue("shelf-1").single()
        val books = (1..10).map { index ->
            referenceBook.copy(
                id = "book-$index",
                title = when (index) {
                    1 -> "Moon Atlas"
                    2 -> "An Archive of Moon Stories"
                    else -> "Catalog Book $index"
                },
                author = if (index == 3) "Moon Writer" else "Contract Author",
                subjects = if (index >= 4) listOf("Moon") else emptyList(),
            )
        }
        val searchablePayload = payload.copy(
            shelfBooksByShelfId = mapOf("shelf-1" to books),
            shelfStandaloneBooksByShelfId = mapOf("shelf-1" to books),
        )

        repository.replace("server-1", searchablePayload, "2026-07-28T08:00:00.000Z")

        val results = repository.search("server-1", "moon")
        assertEquals(8, results.size)
        assertEquals(listOf("book-1", "book-2", "book-3"), results.take(3).map(LocalBook::id))
        driver.close()
    }
}
