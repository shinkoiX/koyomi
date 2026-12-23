package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.catalog.CatalogEntry
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.MangaPageLoadProgress
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderCacheSettings
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.readerCacheSettingsDefaults

data class ReaderContentRequest(
    val bookId: String,
    val bookType: CatalogBookType,
    val contentId: String?,
    val epubNavigationTarget: EpubNavigationTarget? = null,
    val mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
    val entry: CatalogEntry? = null,
)

data class ReaderContentUiState(
    val request: ReaderContentRequest? = null,
    val epubReader: EpubReaderDto? = null,
    val preloadedEpubReaders: List<EpubReaderDto> = emptyList(),
    val mangaReader: MangaReaderDto? = null,
    val cacheSettings: ReaderCacheSettings = readerCacheSettingsDefaults,
    val mangaPageImages: Map<Int, ByteArray> = emptyMap(),
    val loadingMangaPageIndexes: Set<Int> = emptySet(),
    val mangaPageProgress: Map<Int, MangaPageLoadProgress> = emptyMap(),
    val mangaPageErrors: Map<Int, String> = emptyMap(),
    val restoredPosition: ReaderPosition? = null,
    val positionRestoreToken: String? = null,
    val remoteProgressSuggestion: ReaderPosition? = null,
    val isLoading: Boolean = false,
    val error: String? = null,
)

internal val DefaultMangaReaderRequestOptions = MangaReaderRequestOptions(
    pageLayout = MangaResolvedPageLayout.Single,
    readingDirection = MangaReadingDirection.RightToLeft,
    includeCoverInDoublePage = false,
)

internal fun Map<Int, ByteArray>.trimmedMangaPages(
    activePageIndexes: Set<Int>,
    settings: ReaderCacheSettings,
): Map<Int, ByteArray> {
    if (isEmpty() || activePageIndexes.isEmpty()) return this
    val firstActiveIndex = activePageIndexes.min()
    val lastActiveIndex = activePageIndexes.max()
    val retainedEntries = entries.filter { (index) ->
        index.isRetainedMangaPage(activePageIndexes, settings)
    }
    val byteLimit = settings.imageCacheLimitMb
        .takeUnless { it == -1 }
        ?.let { it * BytesPerMegabyte }
        ?: return retainedEntries.associate { it.toPair() }
    val selected = linkedMapOf<Int, ByteArray>()
    var selectedByteCount = 0L
    retainedEntries
        .sortedWith(
            compareBy<Map.Entry<Int, ByteArray>>(
                { it.key !in activePageIndexes },
                {
                    minOf(
                        kotlin.math.abs(it.key - firstActiveIndex),
                        kotlin.math.abs(it.key - lastActiveIndex),
                    )
                },
            ),
        )
        .forEach { entry ->
            val nextByteCount = selectedByteCount + entry.value.size
            if (entry.key in activePageIndexes || nextByteCount <= byteLimit) {
                selected[entry.key] = entry.value
                selectedByteCount = nextByteCount
            }
        }
    return selected
}

internal fun Int.isRetainedMangaPage(
    activePageIndexes: Set<Int>,
    settings: ReaderCacheSettings,
): Boolean {
    if (activePageIndexes.isEmpty() || this in activePageIndexes) return true
    val firstRetainedIndex = if (settings.mangaKeepBehindPageCount == -1) {
        Long.MIN_VALUE
    } else {
        activePageIndexes.min().toLong() - settings.mangaKeepBehindPageCount
    }
    val lastRetainedIndex = if (settings.mangaPreloadAheadPageCount == -1) {
        Long.MAX_VALUE
    } else {
        activePageIndexes.max().toLong() + settings.mangaPreloadAheadPageCount
    }
    return toLong() in firstRetainedIndex..lastRetainedIndex
}

internal fun ReaderContentUiState.withSavedPosition(
    position: ReaderPosition,
): ReaderContentUiState = copy(
    restoredPosition = position,
    epubReader = epubReader?.copy(
        chapters = epubReader.chapters.map { chapter ->
            if (position.contentProgress == 1f && chapter.id == position.contentId) {
                chapter.copy(isCompleted = true)
            } else {
                chapter
            }
        },
    ),
    mangaReader = mangaReader?.copy(
        volumes = mangaReader.volumes.map { volume ->
            if (position.contentProgress == 1f && volume.id == position.contentId) {
                volume.copy(isCompleted = true)
            } else {
                volume
            }
        },
    ),
)

private const val BytesPerMegabyte = 1_024L * 1_024L
