package app.koyomi.android.data

import java.io.File
import java.nio.file.Files
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class CoverDiskCacheTest {
    private lateinit var directory: File

    @Before
    fun setUp() {
        directory = Files.createTempDirectory("cover-cache-test").toFile()
    }

    @After
    fun tearDown() {
        directory.deleteRecursively()
    }

    @Test
    fun `reads bytes written for a url`() {
        val cache = CoverDiskCache(directory, maxSizeBytes = 100)
        val bytes = byteArrayOf(1, 2, 3, 4)

        cache.write("https://example.test/cover/1", bytes)

        assertArrayEquals(bytes, cache.read("https://example.test/cover/1"))
    }

    @Test
    fun `trims least recently used files when over budget`() {
        val cache = CoverDiskCache(directory, maxSizeBytes = 10)
        val firstUrl = "https://example.test/cover/first"
        val secondUrl = "https://example.test/cover/second"
        val firstBytes = ByteArray(6) { 1 }
        val secondBytes = ByteArray(6) { 2 }

        cache.write(firstUrl, firstBytes)
        directory.listFiles().orEmpty().single().setLastModified(1L)
        cache.write(secondUrl, secondBytes)

        assertNull(cache.read(firstUrl))
        assertArrayEquals(secondBytes, cache.read(secondUrl))
    }
}
