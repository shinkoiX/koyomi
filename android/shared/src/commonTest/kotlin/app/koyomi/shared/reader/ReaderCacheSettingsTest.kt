package app.koyomi.shared.reader

import kotlin.test.Test
import kotlin.test.assertEquals

class ReaderCacheSettingsTest {
    @Test
    fun matchesWebPreloadPriorityAndSupportsUnlimitedRanges() {
        assertEquals(
            listOf(5, 3, 6, 7, 2),
            buildReaderPreloadIndexSequence(
                totalCount = 10,
                currentIndex = 4,
                aheadLimit = 3,
                behindLimit = 2,
            ),
        )
        assertEquals(
            listOf(1, 2, 3),
            buildReaderPreloadIndexSequence(
                totalCount = 4,
                currentIndex = 0,
                aheadLimit = -1,
                behindLimit = -1,
            ),
        )
    }
}
