package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaReaderDto
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Test

class ReaderContentCoordinatorTest {
    @Test
    fun retriesTheSameReaderRequestAfterFailure() {
        var attempts = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadEpubReader = { bookId, _ ->
                attempts += 1
                if (attempts == 1) error("offline")
                epubReader(bookId)
            },
            onStateChange = { state = it },
        )

        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")

        assertEquals("Reader could not be opened.", state.error)
        assertFalse(state.isLoading)

        coordinator.retry()

        assertEquals(2, attempts)
        assertNotNull(state.epubReader)
        assertEquals("chapter-2", state.request?.contentId)
        assertEquals(null, state.error)
    }

    @Test
    fun exposesPageFailureAndRetriesWithoutReplacingTheReader() {
        var pageAttempts = 0
        var state = ReaderContentUiState()
        val coordinator = coordinator(
            loadMangaReader = { bookId, _ -> mangaReader(bookId) },
            loadBytes = {
                pageAttempts += 1
                if (pageAttempts == 1) error("offline")
                byteArrayOf(1, 2, 3)
            },
            onStateChange = { state = it },
        )

        coordinator.open("manga-1", CatalogBookType.Manga, "volume-1")

        assertNotNull(state.mangaReader)
        assertEquals("Manga page could not be loaded.", state.mangaPageErrors[7])
        assertFalse(7 in state.loadingMangaPageIndexes)

        coordinator.loadMangaPage(7)

        assertEquals(2, pageAttempts)
        assertArrayEquals(byteArrayOf(1, 2, 3), state.mangaPageImages[7])
        assertFalse(7 in state.mangaPageErrors)

        coordinator.retryMangaPage(7)

        assertEquals(3, pageAttempts)
        assertArrayEquals(byteArrayOf(1, 2, 3), state.mangaPageImages[7])
    }

    private fun coordinator(
        loadEpubReader: suspend (String, String?) -> EpubReaderDto = { bookId, _ ->
            epubReader(bookId)
        },
        loadMangaReader: suspend (String, String?) -> MangaReaderDto = { bookId, _ ->
            mangaReader(bookId)
        },
        loadBytes: suspend (String) -> ByteArray = { byteArrayOf(1) },
        onStateChange: (ReaderContentUiState) -> Unit,
    ) = ReaderContentCoordinator(
        scope = CoroutineScope(Dispatchers.Unconfined),
        loadEpubReader = loadEpubReader,
        loadMangaReader = loadMangaReader,
        loadBytes = loadBytes,
        readerFailureMessage = { "Reader could not be opened." },
        mangaPageFailureMessage = { "Manga page could not be loaded." },
        onStateChange = onStateChange,
    )

    private fun epubReader(bookId: String) = EpubReaderDto(
        bookId = bookId,
        contentRevision = "revision-1",
        title = "Book",
        author = "Author",
        chapters = emptyList(),
        selectedChapterId = "chapter-2",
        selectedChapterTitle = "Chapter 2",
        chapterParagraphs = listOf("Paragraph"),
    )

    private fun mangaReader(bookId: String) = MangaReaderDto(
        author = "Author",
        bookId = bookId,
        contentRevision = "revision-1",
        pages = listOf(
            MangaPageDto(
                imageUrl = "/page-7",
                index = 7,
                sourcePageIndexes = listOf(7),
            ),
        ),
        selectedVolumeId = "volume-1",
        selectedVolumeTitle = "Volume 1",
        title = "Manga",
        volumes = emptyList(),
    )
}
