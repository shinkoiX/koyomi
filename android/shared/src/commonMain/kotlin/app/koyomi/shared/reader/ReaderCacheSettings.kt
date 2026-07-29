package app.koyomi.shared.reader

import kotlinx.serialization.Serializable

@Serializable
data class ReaderCacheSettings(
    val imageCacheLimitMb: Int,
    val textCacheLimitMb: Int,
    val preloadAheadChapterCount: Int,
    val preloadBehindChapterCount: Int,
    val imageWarmAheadChapterCount: Int,
    val imageKeepBehindChapterCount: Int,
    val mangaPreloadAheadPageCount: Int,
    val mangaKeepBehindPageCount: Int,
)

val readerCacheSettingsDefaults = ReaderCacheSettings(
    imageCacheLimitMb = 50,
    textCacheLimitMb = 20,
    preloadAheadChapterCount = 10,
    preloadBehindChapterCount = 5,
    imageWarmAheadChapterCount = 4,
    imageKeepBehindChapterCount = 2,
    mangaPreloadAheadPageCount = 6,
    mangaKeepBehindPageCount = 2,
)

fun buildReaderPreloadIndexSequence(
    totalCount: Int,
    currentIndex: Int,
    aheadLimit: Int,
    behindLimit: Int,
): List<Int> {
    val availableAheadCount = (totalCount - currentIndex - 1).coerceAtLeast(0)
    val availableBehindCount = currentIndex.coerceAtLeast(0)
    val maximumAheadCount = aheadLimit.resolvePreloadCount(availableAheadCount)
    val maximumBehindCount = behindLimit.resolvePreloadCount(availableBehindCount)
    val sequence = mutableListOf<Int>()
    var nextAheadOffset = 1
    var nextBehindOffset = 1

    while (
        nextAheadOffset <= maximumAheadCount ||
        nextBehindOffset <= maximumBehindCount
    ) {
        if (nextAheadOffset <= maximumAheadCount) {
            sequence += currentIndex + nextAheadOffset
            nextAheadOffset += 1
        }
        if (nextBehindOffset <= maximumBehindCount) {
            sequence += currentIndex - nextBehindOffset
            nextBehindOffset += 1
        }
        if (nextAheadOffset <= maximumAheadCount) {
            sequence += currentIndex + nextAheadOffset
            nextAheadOffset += 1
        }
    }

    return sequence
}

private fun Int.resolvePreloadCount(availableCount: Int): Int =
    if (this == -1) availableCount else coerceIn(0, availableCount)
