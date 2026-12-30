package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.ReaderCacheSettings
import app.koyomi.shared.reader.buildReaderPreloadIndexSequence
import app.koyomi.shared.reader.readerCacheSettingsDefaults
import java.util.concurrent.ConcurrentHashMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch

internal data class CachedMangaVolume(
    val reader: MangaReaderDto,
    val images: Map<Int, ByteArray>,
)

private data class CachedEpubChapter(
    val reader: EpubReaderDto,
    val textBytes: Long,
)

private data class WarmedEpubChapter(
    val chapterIndex: Int,
    val images: Map<String, ByteArray>,
) {
    val byteCount: Long
        get() = images.values.sumOf { it.size.toLong() }
}

internal class ReaderPayloadCache(
    private val scope: CoroutineScope,
    private val loadEpubReader: suspend (String, String?) -> EpubReaderDto,
    private val loadEpubReaders: suspend (String, List<String>) -> List<EpubReaderDto>,
    private val loadMangaReader: suspend (
        String,
        String?,
        MangaReaderRequestOptions,
    ) -> MangaReaderDto,
    private val loadBytes: suspend (
        String,
        suspend (Long, Long?) -> Unit,
    ) -> ByteArray,
    private val loadMangaPageBytes: suspend (
        MangaPageDto,
        suspend (Long, Long?) -> Unit,
    ) -> ByteArray = { page, onProgress ->
        loadBytes(page.imageUrl, onProgress)
    },
    private val onEpubCacheChanged: () -> Unit = {},
) {
    private val epubChapters = linkedMapOf<ReaderPayloadCacheKey, CachedEpubChapter>()
    private val warmedEpubChapters = ConcurrentHashMap<String, WarmedEpubChapter>()
    private val onDemandEpubResources = ConcurrentHashMap<String, ByteArray>()
    private val mangaVolumes = linkedMapOf<ReaderPayloadCacheKey, CachedMangaVolume>()
    private val preloadJobs = mutableMapOf<ReaderPayloadCacheKey, Job>()
    private var epubPreloadJob: Job? = null
    private var settings = readerCacheSettingsDefaults

    fun updateSettings(settings: ReaderCacheSettings) {
        this.settings = settings
        trimMangaImages()
    }

    fun prepareForOpen(
        currentRequest: ReaderContentRequest?,
        currentReader: MangaReaderDto?,
        currentImages: Map<Int, ByteArray>,
        nextRequest: ReaderContentRequest,
    ) {
        if (currentRequest != null && currentReader != null) {
            cacheMangaVolume(currentRequest, currentReader, currentImages)
        }
        if (currentRequest != null && currentRequest.bookId != nextRequest.bookId) {
            clear()
        } else if (
            currentRequest?.bookType == CatalogBookType.Manga &&
            currentRequest.mangaOptions != nextRequest.mangaOptions
        ) {
            clearMangaVolumes()
        }
    }

    suspend fun loadEpub(
        bookId: String,
        chapterId: String?,
    ): EpubReaderDto =
        takeCachedEpub(bookId, chapterId)
            ?: (if (chapterId == null) takeDefaultCachedEpub(bookId) else null)
            ?: loadEpubReader(bookId, chapterId)

    fun takeCachedEpub(
        bookId: String,
        chapterId: String?,
    ): EpubReaderDto? {
        val key = ReaderPayloadCacheKey(bookId, chapterId.orEmpty())
        return take(epubChapters, key)?.reader
    }

    private fun takeDefaultCachedEpub(bookId: String): EpubReaderDto? {
        val matchingKey = epubChapters.entries.firstOrNull { (key, cached) ->
            key.bookId == bookId &&
                cached.reader.selectedChapterId == cached.reader.chapters.firstOrNull()?.id
        }?.key ?: return null
        return take(epubChapters, matchingKey)?.reader
    }

    fun adjacentEpubReaders(reader: EpubReaderDto): List<EpubReaderDto> {
        val chapterIndex = reader.chapters.indexOfFirst {
            it.id == reader.selectedChapterId
        }
        return listOfNotNull(
            reader.chapters.getOrNull(chapterIndex - 1)?.id,
            reader.chapters.getOrNull(chapterIndex + 1)?.id,
        ).mapNotNull { chapterId ->
            epubChapters[ReaderPayloadCacheKey(reader.bookId, chapterId)]?.reader
        }
    }

    fun loadedEpub(reader: EpubReaderDto) {
        if (epubChapters.values.any { it.reader.contentRevision != reader.contentRevision }) {
            epubChapters.clear()
            warmedEpubChapters.clear()
            onDemandEpubResources.clear()
        }
        val chapterIndex = reader.chapters.indexOfFirst {
            it.id == reader.selectedChapterId
        }
        cacheEpubChapter(reader, alwaysRetain = true)
        trimEpubChapters(reader, chapterIndex)
        trimWarmedEpubChapters(reader, chapterIndex)

        epubPreloadJob?.cancel()
        epubPreloadJob = scope.launch {
            val textIndexes = buildReaderPreloadIndexSequence(
                totalCount = reader.chapters.size,
                currentIndex = chapterIndex,
                aheadLimit = settings.preloadAheadChapterCount,
                behindLimit = settings.preloadBehindChapterCount,
            )
            preloadEpubText(reader, textIndexes)
            ensureActive()
            val imageIndexes = buildReaderPreloadIndexSequence(
                totalCount = reader.chapters.size,
                currentIndex = chapterIndex,
                aheadLimit = settings.imageWarmAheadChapterCount,
                behindLimit = settings.imageKeepBehindChapterCount,
            )
            preloadEpubImages(reader, imageIndexes)
        }
    }

    fun restoreEpub(readers: List<EpubReaderDto>) {
        readers.forEach { reader -> cacheEpubChapter(reader, alwaysRetain = true) }
    }

    fun snapshotEpubReaders(bookId: String): List<EpubReaderDto> =
        epubChapters.entries
            .filter { it.key.bookId == bookId }
            .map { it.value.reader }

    fun snapshotEpubResources(): Map<String, ByteArray> = buildMap {
        warmedEpubChapters.values.forEach { chapter -> putAll(chapter.images) }
        putAll(onDemandEpubResources)
    }

    fun snapshotEpubResourcePaths(bookId: String): Set<String> = buildSet {
        snapshotEpubReaders(bookId).forEach { reader ->
            addAll(reader.chapterParagraphs.readerImagePaths())
            reader.bookStylesheet?.let { stylesheet ->
                ReaderStylesheetResourcePattern.findAll(stylesheet).forEach { match ->
                    add(match.groupValues[1])
                }
            }
        }
        addAll(onDemandEpubResources.keys)
    }

    suspend fun loadEpubResource(path: String): ByteArray {
        warmedEpubChapters.values.forEach { chapter ->
            chapter.images[path]?.let { return it }
        }
        onDemandEpubResources[path]?.let { return it }
        return loadBytes(path) { _, _ -> }.also { onDemandEpubResources[path] = it }
    }

    suspend fun loadManga(
        bookId: String,
        volumeId: String?,
        options: MangaReaderRequestOptions,
    ): CachedMangaVolume =
        takeCachedManga(bookId, volumeId, options)
            ?: (if (volumeId == null) takeDefaultCachedManga(bookId, options) else null)
            ?: CachedMangaVolume(
                reader = loadMangaReader(bookId, volumeId, options),
                images = emptyMap(),
            )

    fun takeCachedManga(
        bookId: String,
        volumeId: String?,
        options: MangaReaderRequestOptions,
    ): CachedMangaVolume? {
        val key = ReaderPayloadCacheKey(
            bookId,
            mangaCacheContentKey(volumeId.orEmpty(), options),
        )
        return take(mangaVolumes, key)
    }

    private fun takeDefaultCachedManga(
        bookId: String,
        options: MangaReaderRequestOptions,
    ): CachedMangaVolume? {
        val matchingKey = mangaVolumes.entries.firstOrNull { (key, cached) ->
            key.bookId == bookId &&
                key.contentKey == mangaCacheContentKey(cached.reader.selectedVolumeId, options) &&
                cached.reader.selectedVolumeId == cached.reader.volumes.firstOrNull()?.id
        }?.key ?: return null
        return take(mangaVolumes, matchingKey)
    }

    fun loadedManga(
        request: ReaderContentRequest,
        reader: MangaReaderDto,
        images: Map<Int, ByteArray>,
    ) {
        cacheMangaVolume(request, reader, images)
        val volumeIndex = reader.volumes.indexOfFirst {
            it.id == reader.selectedVolumeId
        }
        listOf(
            reader.volumes.getOrNull(volumeIndex - 1)?.id to false,
            reader.volumes.getOrNull(volumeIndex + 1)?.id to true,
        ).forEach { (volumeId, forward) ->
            if (volumeId == null) return@forEach
            val key = ReaderPayloadCacheKey(
                request.bookId,
                mangaCacheContentKey(volumeId, request.mangaOptions),
            )
            if (key in mangaVolumes || key in preloadJobs) return@forEach
            preload(key) {
                runCatching {
                    val adjacent = loadMangaReader(
                        request.bookId,
                        volumeId,
                        request.mangaOptions,
                    )
                    val pages = adjacent.pages.configuredEdge(
                        count = if (forward) {
                            settings.mangaPreloadAheadPageCount
                        } else {
                            settings.mangaKeepBehindPageCount
                        },
                        fromStart = forward,
                    )
                    var adjacentImageByteCount = 0L
                    val adjacentImages = buildMap {
                        pages.forEach { page ->
                            val bytes = loadMangaPageBytes(page) { _, _ -> }
                            if (canAddImage(
                                    bytes.size.toLong(),
                                    mangaImageByteCount() + adjacentImageByteCount,
                                )
                            ) {
                                put(page.index, bytes)
                                adjacentImageByteCount += bytes.size
                            }
                        }
                    }
                    CachedMangaVolume(adjacent, adjacentImages)
                }.onSuccess { cached ->
                    mangaVolumes[key] = cached
                    trimMangaVolumes()
                }
            }
        }
    }

    fun clear() {
        epubChapters.clear()
        warmedEpubChapters.clear()
        onDemandEpubResources.clear()
        mangaVolumes.clear()
        epubPreloadJob?.cancel()
        epubPreloadJob = null
        preloadJobs.values.forEach(Job::cancel)
        preloadJobs.clear()
    }

    private suspend fun preloadEpubText(
        reader: EpubReaderDto,
        orderedIndexes: List<Int>,
    ) {
        val chapterIds = orderedIndexes
            .mapNotNull(reader.chapters::getOrNull)
            .map { it.id }
            .filterNot { chapterId ->
                ReaderPayloadCacheKey(reader.bookId, chapterId) in epubChapters
            }

        chapterIds.chunked(ReaderChapterBatchLimit).forEach { batchIds ->
            currentCoroutineContext().ensureActive()
            if (isTextBudgetReached()) return
            val batch = runCatching {
                loadEpubReaders(reader.bookId, batchIds)
            }.getOrNull() ?: return
            var cacheChanged = false
            var textBudgetRejected = false
            for (chapter in batch) {
                currentCoroutineContext().ensureActive()
                if (!cacheEpubChapter(chapter, alwaysRetain = false)) {
                    textBudgetRejected = true
                    break
                }
                cacheChanged = true
            }
            if (cacheChanged) {
                onEpubCacheChanged()
            }
            if (textBudgetRejected) return
        }
    }

    private suspend fun preloadEpubImages(
        reader: EpubReaderDto,
        orderedIndexes: List<Int>,
    ) {
        for (chapterIndex in orderedIndexes) {
            currentCoroutineContext().ensureActive()
            if (isImageBudgetReached()) return
            val chapterId = reader.chapters.getOrNull(chapterIndex)?.id ?: continue
            if (warmedEpubChapters.containsKey(chapterId)) continue
            val cachedChapter = epubChapters[
                ReaderPayloadCacheKey(reader.bookId, chapterId)
            ] ?: continue
            val images = linkedMapOf<String, ByteArray>()
            for (path in cachedChapter.reader.chapterParagraphs.readerImagePaths()) {
                currentCoroutineContext().ensureActive()
                val bytes = runCatching {
                    loadBytes(path) { _, _ -> }
                }.getOrNull() ?: continue
                if (!canAddImage(bytes.size.toLong(), warmedEpubByteCount() + images.byteCount())) {
                    break
                }
                images[path] = bytes
            }
            warmedEpubChapters[chapterId] = WarmedEpubChapter(chapterIndex, images)
        }
    }

    private fun cacheEpubChapter(
        reader: EpubReaderDto,
        alwaysRetain: Boolean,
    ): Boolean {
        val key = ReaderPayloadCacheKey(reader.bookId, reader.selectedChapterId)
        val cached = CachedEpubChapter(reader, reader.estimatedTextBytes())
        if (!alwaysRetain && !canAddText(cached.textBytes)) return false
        epubChapters[key] = cached
        return true
    }

    private fun trimEpubChapters(
        reader: EpubReaderDto,
        currentIndex: Int,
    ) {
        val retainedIds = reader.chapters.retainedIds(
            currentIndex = currentIndex,
            aheadCount = settings.preloadAheadChapterCount,
            behindCount = settings.preloadBehindChapterCount,
        )
        epubChapters.keys
            .filter { it.bookId == reader.bookId && it.contentKey !in retainedIds }
            .forEach(epubChapters::remove)
        val byteLimit = settings.textCacheLimitMb.byteLimit()
        while (byteLimit != null && epubTextByteCount() > byteLimit) {
            val removableKey = epubChapters.keys
                .filter { it.bookId == reader.bookId && it.contentKey != reader.selectedChapterId }
                .maxByOrNull { key ->
                    kotlin.math.abs(
                        reader.chapters.indexOfFirst { it.id == key.contentKey } - currentIndex,
                    )
                }
                ?: return
            epubChapters.remove(removableKey)
        }
    }

    private fun trimWarmedEpubChapters(
        reader: EpubReaderDto,
        currentIndex: Int,
    ) {
        val retainedIds = reader.chapters.retainedIds(
            currentIndex = currentIndex,
            aheadCount = settings.imageWarmAheadChapterCount,
            behindCount = settings.imageKeepBehindChapterCount,
        )
        warmedEpubChapters.keys
            .filterNot(retainedIds::contains)
            .forEach(warmedEpubChapters::remove)
        val byteLimit = settings.imageCacheLimitMb.byteLimit()
        while (byteLimit != null && warmedEpubByteCount() > byteLimit) {
            val removable = warmedEpubChapters.entries.maxByOrNull {
                kotlin.math.abs(it.value.chapterIndex - currentIndex)
            } ?: return
            warmedEpubChapters.remove(removable.key)
        }
    }

    private fun cacheMangaVolume(
        request: ReaderContentRequest,
        reader: MangaReaderDto,
        images: Map<Int, ByteArray>,
    ) {
        if (request.bookType != CatalogBookType.Manga) return
        val key = ReaderPayloadCacheKey(
            request.bookId,
            mangaCacheContentKey(reader.selectedVolumeId, request.mangaOptions),
        )
        mangaVolumes[key] = CachedMangaVolume(reader, images)
        trimMangaVolumes()
    }

    private fun preload(
        key: ReaderPayloadCacheKey,
        block: suspend () -> Unit,
    ) {
        val job = scope.launch { block() }
        preloadJobs[key] = job
        job.invokeOnCompletion { preloadJobs.remove(key, job) }
    }

    private fun clearMangaVolumes() {
        mangaVolumes.clear()
        preloadJobs
            .filterKeys { it.contentKey.startsWith("manga:") }
            .toList()
            .forEach { (key, job) ->
                job.cancel()
                preloadJobs.remove(key)
            }
    }

    private fun trimMangaVolumes() {
        trim(mangaVolumes, MangaPayloadCacheLimit)
        trimMangaImages()
    }

    private fun trimMangaImages() {
        val byteLimit = settings.imageCacheLimitMb.byteLimit() ?: return
        while (mangaImageByteCount() > byteLimit) {
            val entry = mangaVolumes.entries.firstOrNull { it.value.images.isNotEmpty() } ?: return
            mangaVolumes[entry.key] = entry.value.copy(images = emptyMap())
        }
    }

    private fun canAddText(byteCount: Long): Boolean {
        val byteLimit = settings.textCacheLimitMb.byteLimit() ?: return true
        return epubTextByteCount() + byteCount <= byteLimit
    }

    private fun canAddImage(byteCount: Long, cachedByteCount: Long): Boolean {
        val byteLimit = settings.imageCacheLimitMb.byteLimit() ?: return true
        return cachedByteCount + byteCount <= byteLimit
    }

    private fun isTextBudgetReached(): Boolean {
        val byteLimit = settings.textCacheLimitMb.byteLimit() ?: return false
        return epubTextByteCount() >= byteLimit
    }

    private fun isImageBudgetReached(): Boolean {
        val byteLimit = settings.imageCacheLimitMb.byteLimit() ?: return false
        return warmedEpubByteCount() >= byteLimit
    }

    private fun epubTextByteCount(): Long = epubChapters.values.sumOf { it.textBytes }

    private fun warmedEpubByteCount(): Long =
        warmedEpubChapters.values.sumOf(WarmedEpubChapter::byteCount)

    private fun mangaImageByteCount(): Long =
        mangaVolumes.values.sumOf { it.images.byteCount() }
}

private const val ReaderChapterBatchLimit = 50
private val ReaderStylesheetResourcePattern = Regex("""url\(["']?(/api/books/[^\s"')]+)["']?\)""")
private const val MangaPayloadCacheLimit = 3
private const val BytesPerMegabyte = 1_024L * 1_024L

private data class ReaderPayloadCacheKey(
    val bookId: String,
    val contentKey: String,
)

private fun mangaCacheContentKey(
    volumeId: String,
    options: MangaReaderRequestOptions,
): String = "manga:$volumeId:$options"

private fun <T> take(
    cache: LinkedHashMap<ReaderPayloadCacheKey, T>,
    key: ReaderPayloadCacheKey,
): T? = cache.remove(key)?.also { cache[key] = it }

private fun <T> trim(
    cache: LinkedHashMap<ReaderPayloadCacheKey, T>,
    limit: Int,
) {
    while (cache.size > limit) {
        cache.remove(cache.keys.first())
    }
}

private fun EpubReaderDto.estimatedTextBytes(): Long =
    selectedChapterTitle.encodeToByteArray().size.toLong() +
        chapterParagraphs.sumOf { it.encodeToByteArray().size.toLong() }

private fun List<String>.readerImagePaths(): List<String> =
    flatMap { paragraph ->
        ReaderImageSource.findAll(paragraph).map { match ->
            match.groupValues[1].replace("&amp;", "&")
        }.toList()
    }.distinct()

private val ReaderImageSource = Regex(
    """<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']""",
    RegexOption.IGNORE_CASE,
)

private fun List<app.koyomi.shared.network.ReaderChapterDto>.retainedIds(
    currentIndex: Int,
    aheadCount: Int,
    behindCount: Int,
): Set<String> = buildSet {
    this@retainedIds.getOrNull(currentIndex)?.id?.let(::add)
    buildReaderPreloadIndexSequence(
        totalCount = this@retainedIds.size,
        currentIndex = currentIndex,
        aheadLimit = aheadCount,
        behindLimit = behindCount,
    ).mapNotNullTo(this) { index -> this@retainedIds.getOrNull(index)?.id }
}

private fun List<app.koyomi.shared.network.MangaPageDto>.configuredEdge(
    count: Int,
    fromStart: Boolean,
): List<app.koyomi.shared.network.MangaPageDto> {
    val resolvedCount = if (count == -1) size else count.coerceAtLeast(0)
    return if (fromStart) take(resolvedCount) else takeLast(resolvedCount)
}

private fun Int.byteLimit(): Long? = if (this == -1) null else this * BytesPerMegabyte

private fun Map<*, ByteArray>.byteCount(): Long = values.sumOf { it.size.toLong() }
