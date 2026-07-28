package app.koyomi.shared.catalog

import app.cash.sqldelight.driver.jdbc.sqlite.JdbcSqliteDriver
import app.koyomi.shared.database.KoyomiDatabase
import app.koyomi.shared.network.LibraryCatalogDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class CatalogRepositoryTest {
    @Test
    fun replacesProjectionAndSearchesOfflineMetadata() = runBlocking {
        val driver = JdbcSqliteDriver(JdbcSqliteDriver.IN_MEMORY)
        KoyomiDatabase.Schema.create(driver)
        val repository = CatalogRepository(KoyomiDatabase(driver), Dispatchers.Unconfined)
        val payload = Json { ignoreUnknownKeys = true }.decodeFromString<LibraryCatalogDto>(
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
        assertEquals("", catalog.books.single().coverThumbnailUrl)
        assertEquals(2, catalog.collections.size)
        assertEquals(setOf("shelf-1", "shelf-2"), catalog.collections.map { it.shelfId }.toSet())
        assertTrue(catalog.collections.all { it.sourceType == "upload" })
        assertTrue(catalog.collections.all { it.bookIds == listOf("book-1") })
        assertEquals("Contract Book", repository.search("server-1", "searchable").single().title)
        driver.close()
    }
}
