package app.koyomi.android

import app.koyomi.shared.reader.readerCacheSettingsDefaults
import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderContentModelsTest {
    @Test
    fun trimsMangaImagesToTheSyncedWindowAndKeepsActivePagesOverBudget() {
        val images = (0..5).associateWith { byteArrayOf(it.toByte()) }
        val settings = readerCacheSettingsDefaults.copy(
            imageCacheLimitMb = 0,
            mangaPreloadAheadPageCount = 2,
            mangaKeepBehindPageCount = 1,
        )

        val trimmed = images.trimmedMangaPages(
            activePageIndexes = setOf(2, 3),
            settings = settings,
        )

        assertEquals(setOf(2, 3), trimmed.keys)
    }

    @Test
    fun unlimitedMangaCacheSettingsRetainEveryLoadedPage() {
        val images = (0..5).associateWith { byteArrayOf(it.toByte()) }
        val settings = readerCacheSettingsDefaults.copy(
            imageCacheLimitMb = -1,
            mangaPreloadAheadPageCount = -1,
            mangaKeepBehindPageCount = -1,
        )

        val trimmed = images.trimmedMangaPages(
            activePageIndexes = setOf(3),
            settings = settings,
        )

        assertEquals(images.keys, trimmed.keys)
    }
}
