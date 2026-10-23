package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.ReaderChapterDto
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class ReaderLegacySnapshotTest {
    @Test
    fun showsLegacyContentBeforeTheRefreshCompletesAndPreservesNeighboringChaptersOffline() = runBlocking {
        verifySnapshot(styledCurrentChapter = false)
    }

    @Test
    fun preservesLegacyNeighborsInAPartiallyRefreshedSnapshot() = runBlocking {
        verifySnapshot(styledCurrentChapter = true)
    }

    private suspend fun verifySnapshot(styledCurrentChapter: Boolean) {
        val chapters = (1..3).map { ReaderChapterDto(id = "chapter-$it", title = "Chapter $it", order = it - 1) }
        var snapshot = ReaderDiskSnapshot(
            bookId = "book-1", bookType = CatalogBookType.Epub, position = null,
            serverUpdatedAt = null, savedAtMillis = 42,
            epubReaders = chapters.map { chapter ->
                EpubReaderDto(
                    bookId = "book-1", contentRevision = "revision-1", title = "Book", author = "Author",
                    chapters = chapters, selectedChapterId = chapter.id, selectedChapterTitle = chapter.title,
                    chapterParagraphs = listOf("Paragraph"),
                    bookStylesheet = if (styledCurrentChapter && chapter.id == "chapter-2") ".reader-content {}" else null,
                )
            },
        )
        val repository = object : ReaderSnapshotRepository by NoOpReaderSnapshotRepository {
            override suspend fun read(serverId: String, bookId: String) = snapshot
            override suspend fun saveEpubContent(
                serverId: String, readers: List<EpubReaderDto>, resources: Map<String, ByteArray>,
                retainedResourcePaths: Set<String>,
            ) {
                snapshot = snapshot.copy(epubReaders = readers)
            }
        }
        val refresh = CompletableDeferred<EpubReaderDto>()
        var state = ReaderContentUiState()
        val coordinator = ReaderContentCoordinator(
            scope = CoroutineScope(Dispatchers.Unconfined),
            loadEpubReader = { _, _ -> refresh.await() },
            loadEpubReaders = { _, _ -> error("Offline") },
            loadMangaReader = { _, _, _ -> error("Not used") },
            loadBytes = { _, _ -> error("Offline") },
            loadReadingProgress = { null }, saveReadingProgress = { position, _ -> position },
            snapshotServerId = { "server-1" }, snapshotRepository = repository,
            onProgressProjectionChanged = {}, readerFailureMessage = { "Reader unavailable" },
            mangaPageFailureMessage = { "Image unavailable" }, onStateChange = { state = it },
        )
        coordinator.open("book-1", CatalogBookType.Epub, "chapter-2")
        assertEquals("chapter-2", state.epubReader?.selectedChapterId)
        assertFalse(state.isLoading)
        assertEquals(listOf("chapter-1", "chapter-2", "chapter-3"), snapshot.epubReaders.map { it.selectedChapterId }.sorted())
        refresh.completeExceptionally(IllegalStateException("Offline"))
        assertNull(state.error)
        coordinator.open("book-1", CatalogBookType.Epub, "chapter-3")
        assertEquals("chapter-3", state.epubReader?.selectedChapterId)
        assertNull(state.error)
        assertEquals(listOf("chapter-1", "chapter-2", "chapter-3"), snapshot.epubReaders.map { it.selectedChapterId }.sorted())
    }
}
