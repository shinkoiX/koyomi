package app.koyomi.android.data

import app.koyomi.android.DefaultMangaReaderRequestOptions
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.network.ReaderChapterDto
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderPosition
import java.nio.file.Files
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FileReaderSnapshotRepositoryTest {
    @Test
    fun restoresEpubContentPositionAndResourcesFromDisk() = runTest {
        val repository = repository()
        val reader = epubReader("book-1", "chapter-2")
        val position = position("book-1", "chapter-2")

        repository.prepare("server-1", "book-1", CatalogBookType.Epub)
        repository.saveEpubContent(
            serverId = "server-1",
            readers = listOf(reader),
            resources = mapOf("/api/books/book-1/resource?path=image.jpg" to byteArrayOf(1, 2, 3)),
            retainedResourcePaths = setOf("/api/books/book-1/resource?path=image.jpg"),
        )
        repository.savePosition(
            serverId = "server-1",
            bookType = CatalogBookType.Epub,
            position = position,
            serverUpdatedAt = "2026-08-13T12:00:00.000Z",
        )
        repository.saveEpubContent(
            serverId = "server-1",
            readers = listOf(reader),
            resources = emptyMap(),
            retainedResourcePaths = setOf("/api/books/book-1/resource?path=image.jpg"),
        )

        val restored = repository.read("server-1", "book-1")

        assertEquals(position.copy(updatedAt = null), restored?.position)
        assertEquals("2026-08-13T12:00:00.000Z", restored?.serverUpdatedAt)
        assertEquals(listOf(reader), restored?.epubReaders)
        assertArrayEquals(
            byteArrayOf(1, 2, 3),
            repository.loadEpubResource(
                serverId = "server-1",
                bookId = "book-1",
                contentRevision = "revision-1",
                path = "/api/books/book-1/resource?path=image.jpg",
            ),
        )

        repository.saveEpubContent(
            serverId = "server-1",
            readers = listOf(reader),
            resources = emptyMap(),
            retainedResourcePaths = emptySet(),
        )
        assertNull(
            repository.loadEpubResource(
                serverId = "server-1",
                bookId = "book-1",
                contentRevision = "revision-1",
                path = "/api/books/book-1/resource?path=image.jpg",
            ),
        )
    }

    @Test
    fun keepsOnlyThePreparedBookAndTheRetainedMangaPages() = runTest {
        val repository = repository()
        val reader = mangaReader("book-2")

        repository.prepare("server-1", "book-1", CatalogBookType.Epub)
        repository.savePosition(
            serverId = "server-1",
            bookType = CatalogBookType.Epub,
            position = position("book-1", "chapter-1"),
            serverUpdatedAt = null,
        )
        repository.prepare("server-1", "book-2", CatalogBookType.Manga)
        repository.saveMangaContent(
            serverId = "server-1",
            reader = reader,
            options = DefaultMangaReaderRequestOptions,
            images = mapOf(
                0 to byteArrayOf(0),
                1 to byteArrayOf(1),
                2 to byteArrayOf(2),
            ),
            retainedPageIndexes = setOf(0, 1, 2),
        )
        repository.saveMangaContent(
            serverId = "server-1",
            reader = reader,
            options = DefaultMangaReaderRequestOptions,
            images = mapOf(
                1 to byteArrayOf(1),
                2 to byteArrayOf(2),
            ),
            retainedPageIndexes = setOf(1, 2),
        )
        repository.savePosition(
            serverId = "server-1",
            bookType = CatalogBookType.Manga,
            position = position("book-2", "volume-1").copy(anchorIndex = 1),
            serverUpdatedAt = null,
        )

        assertNull(repository.read("server-1", "book-1"))
        val restored = repository.read("server-1", "book-2")
        assertEquals(setOf(1, 2), restored?.mangaImageIndexes)
        assertEquals(setOf(1), restored?.mangaImages?.keys)
        assertArrayEquals(
            byteArrayOf(2),
            repository.loadMangaPage(
                serverId = "server-1",
                bookId = "book-2",
                contentRevision = "revision-1",
                volumeId = "volume-1",
                options = DefaultMangaReaderRequestOptions,
                pageIndex = 2,
            ),
        )
        assertNull(
            repository.loadMangaPage(
                serverId = "server-1",
                bookId = "book-2",
                contentRevision = "revision-1",
                volumeId = "volume-1",
                options = DefaultMangaReaderRequestOptions.copy(pageLayout = MangaResolvedPageLayout.Double),
                pageIndex = 2,
            ),
        )
    }

    private fun repository(): FileReaderSnapshotRepository {
        val root = Files.createTempDirectory("reader-snapshot-test").toFile()
        return FileReaderSnapshotRepository(
            stateDirectory = root.resolve("state"),
            contentDirectory = root.resolve("content"),
            dispatcher = Dispatchers.Unconfined,
        )
    }
}

private fun epubReader(bookId: String, chapterId: String) = EpubReaderDto(
    bookId = bookId,
    contentRevision = "revision-1",
    title = "Book",
    author = "Author",
    chapters = listOf(
        ReaderChapterDto(id = "chapter-1", title = "Chapter 1", order = 0),
        ReaderChapterDto(id = "chapter-2", title = "Chapter 2", order = 1),
    ),
    selectedChapterId = chapterId,
    selectedChapterTitle = "Chapter 2",
    chapterParagraphs = listOf("<p>Cached text</p>"),
)

private fun mangaReader(bookId: String) = MangaReaderDto(
    author = "Author",
    bookId = bookId,
    contentRevision = "revision-1",
    pages = (0..2).map { index ->
        MangaPageDto(
            height = 1_600,
            imageUrl = "/page/$index",
            index = index,
            sourcePageIndexes = listOf(index),
            width = 1_200,
        )
    },
    selectedVolumeId = "volume-1",
    selectedVolumeTitle = "Volume 1",
    title = "Manga",
    volumes = listOf(ReaderChapterDto(id = "volume-1", title = "Volume 1", order = 0)),
)

private fun position(bookId: String, contentId: String) = ReaderPosition(
    bookId = bookId,
    contentId = contentId,
    contentTitle = "Content",
    contentRevision = "revision-1",
    anchorIndex = 4,
    anchorOffsetPx = 2f,
    contentProgress = 0.5f,
    bookProgress = 0.25f,
)
