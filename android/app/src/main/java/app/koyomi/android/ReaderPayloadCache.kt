package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.MangaReaderRequestOptions
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

internal data class CachedMangaVolume(
    val reader: MangaReaderDto,
    val images: Map<Int, ByteArray>,
)

internal class ReaderPayloadCache(
    private val scope: CoroutineScope,
    private val loadEpubReader: suspend (String, String?) -> EpubReaderDto,
    private val loadMangaReader: suspend (
        String,
        String?,
        MangaReaderRequestOptions,
    ) -> MangaReaderDto,
    private val loadBytes: suspend (
        String,
        suspend (Long, Long?) -> Unit,
    ) -> ByteArray,
) {
    private val epubChapters = linkedMapOf<ReaderPayloadCacheKey, EpubReaderDto>()
    private val mangaVolumes = linkedMapOf<ReaderPayloadCacheKey, CachedMangaVolume>()
    private val preloadJobs = mutableMapOf<ReaderPayloadCacheKey, Job>()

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
    ): EpubReaderDto {
        val key = ReaderPayloadCacheKey(bookId, chapterId.orEmpty())
        return take(epubChapters, key) ?: loadEpubReader(bookId, chapterId)
    }

    fun loadedEpub(reader: EpubReaderDto) {
        cacheEpubChapter(reader)
        val chapterIndex = reader.chapters.indexOfFirst {
            it.id == reader.selectedChapterId
        }
        listOfNotNull(
            reader.chapters.getOrNull(chapterIndex - 1)?.id,
            reader.chapters.getOrNull(chapterIndex + 1)?.id,
        ).forEach { chapterId ->
            val key = ReaderPayloadCacheKey(reader.bookId, chapterId)
            if (key in epubChapters || key in preloadJobs) return@forEach
            preload(key) {
                runCatching { loadEpubReader(reader.bookId, chapterId) }
                    .onSuccess(::cacheEpubChapter)
            }
        }
    }

    suspend fun loadManga(
        bookId: String,
        volumeId: String?,
        options: MangaReaderRequestOptions,
    ): CachedMangaVolume {
        val key = ReaderPayloadCacheKey(
            bookId,
            mangaCacheContentKey(volumeId.orEmpty(), options),
        )
        return take(mangaVolumes, key)
            ?: CachedMangaVolume(
                reader = loadMangaReader(bookId, volumeId, options),
                images = emptyMap(),
            )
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
                    val pages = if (forward) {
                        adjacent.pages.take(6)
                    } else {
                        adjacent.pages.takeLast(2)
                    }
                    val adjacentImages = buildMap {
                        pages.forEach { page ->
                            put(page.index, loadBytes(page.imageUrl) { _, _ -> })
                        }
                    }
                    CachedMangaVolume(adjacent, adjacentImages)
                }.onSuccess { cached ->
                    mangaVolumes[key] = cached
                    trim(mangaVolumes)
                }
            }
        }
    }

    fun clear() {
        epubChapters.clear()
        mangaVolumes.clear()
        preloadJobs.values.forEach(Job::cancel)
        preloadJobs.clear()
    }

    private fun cacheEpubChapter(reader: EpubReaderDto) {
        val key = ReaderPayloadCacheKey(reader.bookId, reader.selectedChapterId)
        epubChapters[key] = reader
        trim(epubChapters)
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
        trim(mangaVolumes)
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
}

private const val ReaderPayloadCacheLimit = 3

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

private fun <T> trim(cache: LinkedHashMap<ReaderPayloadCacheKey, T>) {
    while (cache.size > ReaderPayloadCacheLimit) {
        cache.remove(cache.keys.first())
    }
}
