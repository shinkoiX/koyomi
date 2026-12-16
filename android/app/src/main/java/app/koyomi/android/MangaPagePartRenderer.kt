package app.koyomi.android

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import app.koyomi.shared.network.MangaPageDto
import app.koyomi.shared.network.MangaPagePartDto
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

internal fun interface MangaPagePartComposer {
    suspend fun compose(
        parts: List<MangaPagePartDto>,
        sourceBytesByUrl: Map<String, ByteArray>,
    ): ByteArray
}

internal object AndroidMangaPagePartComposer : MangaPagePartComposer {
    override suspend fun compose(
        parts: List<MangaPagePartDto>,
        sourceBytesByUrl: Map<String, ByteArray>,
    ): ByteArray = withContext(Dispatchers.Default) {
        val decodedByUrl = mutableMapOf<String, Bitmap>()
        var outputBitmap: Bitmap? = null

        try {
            sourceBytesByUrl.forEach { (url, bytes) ->
                decodedByUrl[url] = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                    ?: error("Failed to decode manga source page bitmap.")
            }

            val resolvedParts = parts.map { part ->
                val bitmap = checkNotNull(decodedByUrl[part.imageUrl])
                val crop = part.crop
                val srcLeft = (crop?.left ?: 0).coerceIn(0, max(bitmap.width - 1, 0))
                val srcTop = (crop?.top ?: 0).coerceIn(0, max(bitmap.height - 1, 0))
                val srcWidth = (crop?.width ?: bitmap.width).coerceIn(1, max(bitmap.width - srcLeft, 1))
                val srcHeight = (crop?.height ?: bitmap.height).coerceIn(1, max(bitmap.height - srcTop, 1))
                ResolvedBitmapPart(
                    bitmap = bitmap,
                    srcRect = Rect(srcLeft, srcTop, srcLeft + srcWidth, srcTop + srcHeight),
                    srcWidth = srcWidth,
                    srcHeight = srcHeight,
                )
            }

            val outputHeight = resolvedParts.maxOf { it.srcHeight }.coerceAtLeast(1)
            val scaledParts = resolvedParts.map { part ->
                val drawWidth = if (part.srcHeight == outputHeight) {
                    part.srcWidth
                } else {
                    max(1, (part.srcWidth.toDouble() * outputHeight / part.srcHeight).roundToInt())
                }
                ScaledBitmapPart(
                    bitmap = part.bitmap,
                    srcRect = part.srcRect,
                    drawWidth = drawWidth,
                    drawHeight = outputHeight,
                )
            }
            val outputWidth = scaledParts.sumOf { it.drawWidth }.coerceAtLeast(1)
            val canvasBitmap = Bitmap.createBitmap(outputWidth, outputHeight, Bitmap.Config.ARGB_8888)
            outputBitmap = canvasBitmap

            val canvas = Canvas(canvasBitmap)
            canvas.drawColor(Color.WHITE)
            val paint = Paint(Paint.FILTER_BITMAP_FLAG)
            var offsetX = 0

            scaledParts.forEach { part ->
                val dstRect = Rect(offsetX, 0, offsetX + part.drawWidth, part.drawHeight)
                canvas.drawBitmap(part.bitmap, part.srcRect, dstRect, paint)
                offsetX += part.drawWidth
            }

            val stream = ByteArrayOutputStream()
            check(canvasBitmap.compress(Bitmap.CompressFormat.JPEG, 92, stream)) {
                "Failed to encode composed manga page image."
            }
            stream.toByteArray()
        } finally {
            outputBitmap?.recycle()
            decodedByUrl.values.forEach { bitmap ->
                if (!bitmap.isRecycled) {
                    bitmap.recycle()
                }
            }
        }
    }

    private data class ResolvedBitmapPart(
        val bitmap: Bitmap,
        val srcRect: Rect,
        val srcWidth: Int,
        val srcHeight: Int,
    )

    private data class ScaledBitmapPart(
        val bitmap: Bitmap,
        val srcRect: Rect,
        val drawWidth: Int,
        val drawHeight: Int,
    )
}

internal class MangaPageByteLoader(
    private val scope: CoroutineScope,
    private val loadBytes: suspend (
        pathOrUrl: String,
        onProgress: suspend (Long, Long?) -> Unit,
    ) -> ByteArray,
    private val composer: MangaPagePartComposer = AndroidMangaPagePartComposer,
    private val maxRawCacheEntries: Int = DefaultMaxRawSourceCacheEntries,
    private val maxRawCacheBytes: Long = DefaultMaxRawSourceCacheBytes,
) {
    private val cacheMutex = Mutex()
    private val rawSourceCache = LinkedHashMap<String, ByteArray>(16, 0.75f, true)
    private val inflightLoads = mutableMapOf<String, CompletableDeferred<ByteArray>>()
    private var rawSourceCacheBytes = 0L

    suspend fun loadPageBytes(
        page: MangaPageDto,
        onProgress: suspend (Long, Long?) -> Unit,
    ): ByteArray {
        val parts = page.parts
        if (parts.isEmpty()) {
            return loadBytes(page.imageUrl, onProgress)
        }

        if (parts.size == 1 && parts[0].crop == null) {
            return loadBytes(parts[0].imageUrl, onProgress)
        }

        val uniqueUrls = parts.map { it.imageUrl }.distinct()
        val progressMutex = Mutex()
        val partProgress = mutableMapOf<String, Pair<Long, Long?>>()

        suspend fun publishProgress(url: String, received: Long, total: Long?) {
            val (sumReceived, sumTotal) = progressMutex.withLock {
                partProgress[url] = received to total
                var totalReceived = 0L
                var totalExpected: Long? = 0L
                partProgress.values.forEach { (r, t) ->
                    totalReceived += r
                    totalExpected = if (t == null || totalExpected == null) null else totalExpected + t
                }
                totalReceived to totalExpected
            }
            onProgress(sumReceived, sumTotal)
        }

        val sourceBytesByUrl = coroutineScope {
            uniqueUrls.map { url ->
                async {
                    val bytes = loadSharedRawSource(url) { received, total ->
                        publishProgress(url, received, total)
                    }
                    publishProgress(url, bytes.size.toLong(), bytes.size.toLong())
                    url to bytes
                }
            }.awaitAll().toMap()
        }

        return composer.compose(parts, sourceBytesByUrl)
    }

    suspend fun clear() {
        cacheMutex.withLock {
            rawSourceCache.clear()
            rawSourceCacheBytes = 0L
        }
    }

    private suspend fun loadSharedRawSource(
        url: String,
        onProgress: suspend (Long, Long?) -> Unit,
    ): ByteArray {
        var shouldFetch = false
        val deferred = cacheMutex.withLock {
            rawSourceCache[url]?.let { return it }
            inflightLoads[url] ?: CompletableDeferred<ByteArray>().also { created ->
                inflightLoads[url] = created
                shouldFetch = true
            }
        }

        if (shouldFetch) {
            scope.launch {
                val result = runCatching { loadBytes(url, onProgress) }
                cacheMutex.withLock {
                    inflightLoads.remove(url)
                    result.getOrNull()?.let { bytes ->
                        storeRawSourceLocked(url, bytes)
                    }
                }
                result.fold(
                    onSuccess = deferred::complete,
                    onFailure = deferred::completeExceptionally,
                )
            }
        }

        return deferred.await()
    }

    private fun storeRawSourceLocked(url: String, bytes: ByteArray) {
        if (bytes.size.toLong() > maxRawCacheBytes) return
        rawSourceCache.remove(url)?.let { previous ->
            rawSourceCacheBytes -= previous.size.toLong()
        }
        rawSourceCache[url] = bytes
        rawSourceCacheBytes += bytes.size.toLong()

        val iterator = rawSourceCache.entries.iterator()
        while (
            iterator.hasNext() &&
            (rawSourceCache.size > maxRawCacheEntries || rawSourceCacheBytes > maxRawCacheBytes)
        ) {
            val oldest = iterator.next()
            rawSourceCacheBytes -= oldest.value.size.toLong()
            iterator.remove()
        }
    }
}

private const val DefaultMaxRawSourceCacheEntries = 16
private const val DefaultMaxRawSourceCacheBytes = 32L * 1024L * 1024L
