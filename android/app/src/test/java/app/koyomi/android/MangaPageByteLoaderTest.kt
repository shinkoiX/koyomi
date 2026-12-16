package app.koyomi.android

import app.koyomi.shared.network.MangaPageCropDto
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaPagePartDto
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.delay
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class MangaPageByteLoaderTest {
    @Test
    fun fallsBackToLegacyImageUrlWhenPartsEmpty() = runTest {
        val fetchedUrls = mutableListOf<String>()
        val loader = MangaPageByteLoader(
            scope = backgroundScope,
            loadBytes = { url, _ ->
                fetchedUrls += url
                byteArrayOf(1, 2, 3)
            },
            composer = { _, _ -> error("composer should not be called") },
        )

        val result = loader.loadPageBytes(
            page = MangaPageDto(
                height = 1600,
                imageUrl = "/api/books/b/manga/volumes/v/pages/0.webp",
                index = 0,
                sourcePageIndexes = listOf(0),
                width = 1100,
            ),
            onProgress = { _, _ -> },
        )

        assertArrayEquals(byteArrayOf(1, 2, 3), result)
        assertEquals(listOf("/api/books/b/manga/volumes/v/pages/0.webp"), fetchedUrls)
    }

    @Test
    fun fetchesSingleUncroppedPartDirectlyWithoutComposing() = runTest {
        val fetchedUrls = mutableListOf<String>()
        val loader = MangaPageByteLoader(
            scope = backgroundScope,
            loadBytes = { url, _ ->
                fetchedUrls += url
                byteArrayOf(4, 5, 6)
            },
            composer = { _, _ -> error("composer should not be called") },
        )

        val result = loader.loadPageBytes(
            page = MangaPageDto(
                height = 2000,
                imageUrl = "/legacy/pages/0.webp",
                index = 0,
                parts = listOf(
                    MangaPagePartDto(
                        height = 2000,
                        imageUrl = "https://media.example/source-pages/0",
                        width = 1400,
                    ),
                ),
                sourcePageIndexes = listOf(0),
                width = 1400,
            ),
            onProgress = { _, _ -> },
        )

        assertArrayEquals(byteArrayOf(4, 5, 6), result)
        assertEquals(listOf("https://media.example/source-pages/0"), fetchedUrls)
    }

    @Test
    fun deduplicatesSharedSpreadFetchAcrossSplitHalvesAndComposesDoublePages() = runTest {
        val fetchedUrls = mutableListOf<String>()
        val composedCalls = mutableListOf<List<MangaPagePartDto>>()
        val loader = MangaPageByteLoader(
            scope = backgroundScope,
            loadBytes = { url, _ ->
                fetchedUrls += url
                delay(10)
                url.encodeToByteArray()
            },
            composer = { parts, sourceBytesByUrl ->
                composedCalls += parts
                parts.joinToString("|") { part ->
                    val bytes = checkNotNull(sourceBytesByUrl[part.imageUrl])
                    "${bytes.decodeToString()}@${part.crop?.left ?: -1}"
                }.encodeToByteArray()
            },
        )

        val spreadUrl = "https://media.example/source-pages/1"
        val rightHalfPage = MangaPageDto(
            height = 2000,
            imageUrl = "/legacy/pages/1.webp",
            index = 1,
            parts = listOf(
                MangaPagePartDto(
                    crop = MangaPageCropDto(height = 2000, left = 1400, top = 0, width = 1400),
                    height = 2000,
                    imageUrl = spreadUrl,
                    width = 1400,
                ),
            ),
            sourcePageIndexes = listOf(1),
            width = 1400,
        )
        val leftHalfPage = MangaPageDto(
            height = 2000,
            imageUrl = "/legacy/pages/2.webp",
            index = 2,
            parts = listOf(
                MangaPagePartDto(
                    crop = MangaPageCropDto(height = 2000, left = 0, top = 0, width = 1400),
                    height = 2000,
                    imageUrl = spreadUrl,
                    width = 1400,
                ),
            ),
            sourcePageIndexes = listOf(1),
            width = 1400,
        )

        val (rightBytes, leftBytes) = listOf(
            async { loader.loadPageBytes(rightHalfPage) { _, _ -> } },
            async { loader.loadPageBytes(leftHalfPage) { _, _ -> } },
        ).awaitAll()

        assertEquals("$spreadUrl@1400", rightBytes.decodeToString())
        assertEquals("$spreadUrl@0", leftBytes.decodeToString())
        assertEquals(listOf(spreadUrl), fetchedUrls)

        val mergedDoublePage = MangaPageDto(
            height = 2000,
            imageUrl = "/legacy/pages/3.webp",
            index = 3,
            parts = listOf(
                MangaPagePartDto(height = 2000, imageUrl = "https://media.example/source-pages/3", width = 1400),
                MangaPagePartDto(height = 2000, imageUrl = "https://media.example/source-pages/2", width = 1400),
            ),
            sourcePageIndexes = listOf(2, 3),
            width = 2800,
        )
        val doubleBytes = loader.loadPageBytes(mergedDoublePage) { _, _ -> }

        assertEquals(
            "https://media.example/source-pages/3@-1|https://media.example/source-pages/2@-1",
            doubleBytes.decodeToString(),
        )
        assertEquals(3, composedCalls.size)
    }
}
