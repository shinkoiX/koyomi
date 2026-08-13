package app.koyomi.shared.network

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.jsonObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ApiContractFixtureTest {
    private val json = Json {
        explicitNulls = false
        ignoreUnknownKeys = true
    }

    @Test
    fun decodesConnectedAlphaContracts() {
        val compatibility = json.decodeFromString<CompatibilityDto>(fixture("compatibility.json"))
        val catalog = json.decodeFromString<LibraryCatalogDto>(fixture("catalog.json"))
        val reader = json.decodeFromString<EpubReaderDto>(fixture("epub-reader.json"))
        val bookChapters = json.decodeFromString<BookChaptersDto>(fixture("book-chapters.json"))
        val notifications = json.decodeFromString<NotificationsDto>(fixture("notifications.json"))
        val mangaReader = json.decodeFromString<MangaReaderDto>(fixture("manga-reader.json"))
        val readingProgress = json.decodeFromString<ReadingProgressDto>(
            fixture("reading-progress.json"),
        )
        val currentReadingBook = json.decodeFromString<CurrentReadingBookDto>(
            """{"id":"book-1","title":"Ignored presentation field"}""",
        )
        val catalogBook = catalog.shelfBooksByShelfId.getValue("shelf-1").single()

        assertEquals(3, compatibility.protocolVersion)
        assertEquals("Contract Book", catalogBook.title)
        assertEquals("9780000000001", catalogBook.isbn)
        assertEquals(listOf("Fantasy", "Archive"), catalogBook.subjects)
        assertTrue(catalog.shelfStandaloneBooksByShelfId.getValue("shelf-1").isEmpty())
        assertEquals(5, catalog.shelfCards.single().covers.size)
        assertEquals(
            "upload",
            catalog.shelfCollectionsByShelfId.getValue("shelf-1").single().sourceType,
        )
        assertEquals(
            listOf("book-1"),
            catalog.shelfCollectionBookIdsByShelfId.getValue("shelf-1").getValue("collection-1"),
        )
        assertEquals("revision-2", reader.contentRevision)
        assertTrue(reader.chapterParagraphs.single().contains("<ruby>"))
        assertEquals("Part One", bookChapters.chapters.first().majorTitle)
        assertEquals(184, bookChapters.chapters.last().pageCount)
        assertTrue(bookChapters.chapters.last().isCompleted)
        assertEquals(1, notifications.unreadCount)
        assertEquals("Shelf scan completed", notifications.notifications.single().title)
        assertEquals("chapter-2", readingProgress.chapterId)
        assertEquals(18, readingProgress.paragraphIndex)
        assertEquals(0.75f, readingProgress.chapterProgress)
        assertEquals("book-1", currentReadingBook.id)
        assertEquals(listOf(0, 1), mangaReader.pages.single().sourcePageIndexes)
        assertEquals(2_200, mangaReader.pages.single().width)
    }

    @Test
    fun normalizesExplicitHouseholdServerAddresses() {
        assertEquals("http://192.168.1.20:3000", normalizeServerUrl("192.168.1.20:3000/"))
        assertEquals("https://reader.example.test", normalizeServerUrl("https://reader.example.test/"))
    }

    @Test
    fun encodesMissingProgressVersionAsAnExplicitNull() {
        val requestJson = json.encodeToString(
            UpdateReadingProgressRequestDto(
                chapterId = "chapter-1",
                chapterTitle = "Chapter 1",
                contentRevision = "revision-1",
                paragraphIndex = 0,
                paragraphOffsetPx = 0f,
                chapterProgress = 0f,
                bookProgress = 0f,
                expectedUpdatedAt = JsonNull,
            ),
        )

        assertEquals(JsonNull, Json.parseToJsonElement(requestJson).jsonObject["expectedUpdatedAt"])
    }

    private fun fixture(name: String): String =
        checkNotNull(javaClass.getResource("/contracts/$name")).readText()
}
