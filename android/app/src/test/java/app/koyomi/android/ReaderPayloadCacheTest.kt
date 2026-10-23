package app.koyomi.android

import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.ReaderChapterDto
import app.koyomi.shared.reader.readerCacheSettingsDefaults
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderPayloadCacheTest {
    @Test
    fun retainsStylesheetFontsWhenSavingARestoredSnapshot() {
        val font = "/api/books/book-1/resource?path=font.woff2&v=1"
        val cache = ReaderPayloadCache(
            scope = CoroutineScope(Dispatchers.Unconfined),
            loadEpubReader = { _, _ -> error("Not used") },
            loadEpubReaders = { _, _ -> error("Not used") },
            loadMangaReader = { _, _, _ -> error("Not used") },
            loadBytes = { _, _ -> error("Not used") },
        )
        cache.restoreEpub(listOf(epubReader(emptyList(), "chapter-1").copy(
            bookStylesheet = """@font-face{font-family:Book;src:url("$font")}""",
        )))
        assertEquals(setOf("/image-chapter-1", font), cache.snapshotEpubResourcePaths("book-1"))
    }

    @Test
    fun preloadsConfiguredChapterTextAndImageWindows() {
        val chapters = List(6) { index ->
            ReaderChapterDto(
                id = "chapter-$index",
                title = "Chapter $index",
                order = index,
            )
        }
        val batches = mutableListOf<List<String>>()
        val loadedImages = mutableListOf<String>()
        val cache = ReaderPayloadCache(
            scope = CoroutineScope(Dispatchers.Unconfined),
            loadEpubReader = { _, chapterId ->
                epubReader(chapters, checkNotNull(chapterId))
            },
            loadEpubReaders = { _, chapterIds ->
                batches += chapterIds
                chapterIds.map { epubReader(chapters, it) }
            },
            loadMangaReader = { _, _, _ -> error("Manga is not used in this test.") },
            loadBytes = { path, _ ->
                loadedImages += path
                path.encodeToByteArray()
            },
        )
        cache.updateSettings(
            readerCacheSettingsDefaults.copy(
                textCacheLimitMb = -1,
                preloadAheadChapterCount = 2,
                preloadBehindChapterCount = 1,
                imageCacheLimitMb = -1,
                imageWarmAheadChapterCount = 1,
                imageKeepBehindChapterCount = 1,
            ),
        )

        cache.loadedEpub(epubReader(chapters, "chapter-2"))

        assertEquals(listOf(listOf("chapter-3", "chapter-1", "chapter-4")), batches)
        assertEquals(listOf("/image-chapter-3", "/image-chapter-1"), loadedImages)

        runBlocking { cache.loadEpubResource("/image-chapter-3") }

        assertEquals(listOf("/image-chapter-3", "/image-chapter-1"), loadedImages)
    }

    private fun epubReader(
        chapters: List<ReaderChapterDto>,
        chapterId: String,
    ) = EpubReaderDto(
        bookId = "book-1",
        contentRevision = "revision-1",
        title = "Book",
        author = "Author",
        chapters = chapters,
        selectedChapterId = chapterId,
        selectedChapterTitle = chapterId,
        chapterParagraphs = listOf("""<img src="/image-$chapterId">"""),
    )
}
