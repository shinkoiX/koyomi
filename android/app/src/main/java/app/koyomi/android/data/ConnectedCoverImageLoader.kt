package app.koyomi.android.data

import androidx.compose.ui.graphics.ImageBitmap
import app.koyomi.core.designsystem.KoyomiCoverImageLoader
import app.koyomi.core.designsystem.KoyomiCoverImageRequest
import app.koyomi.core.designsystem.KoyomiCoverImageResult
import app.koyomi.core.designsystem.KoyomiCoverImageSource
import app.koyomi.shared.network.KoyomiApiClient
import java.io.File
import java.util.LinkedHashMap
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.withContext

internal class ConnectedCoverImageLoader(
    private val apiClient: () -> KoyomiApiClient?,
    cacheDirectory: File,
    private val requestScope: CoroutineScope,
) : KoyomiCoverImageLoader {
    private val diskCache = CoverDiskCache(cacheDirectory, DISK_CACHE_SIZE_BYTES)
    private val memoryCache = LinkedHashMap<CoverRequestKey, ImageBitmap>(32, 0.75f, true)
    private val decodedRequests = mutableMapOf<CoverRequestKey, Deferred<KoyomiCoverImageResult?>>()
    private val networkRequests = mutableMapOf<String, Deferred<ByteArray?>>()
    private val lock = Any()
    private var memoryCacheSizeBytes = 0L

    override fun peek(request: KoyomiCoverImageRequest): KoyomiCoverImageResult? {
        val client = apiClient() ?: return null
        val key = request.toKey(client.resolveUrl(request.coverUrl))
        val image = synchronized(lock) { memoryCache[key] } ?: return null
        return KoyomiCoverImageResult(image, KoyomiCoverImageSource.Memory)
    }

    override suspend fun load(request: KoyomiCoverImageRequest): KoyomiCoverImageResult? {
        val client = apiClient() ?: return null
        val resolvedUrl = client.resolveUrl(request.coverUrl)
        val key = request.toKey(resolvedUrl)
        synchronized(lock) { memoryCache[key] }?.let { image ->
            return KoyomiCoverImageResult(image, KoyomiCoverImageSource.Memory)
        }

        val deferred = synchronized(lock) {
            decodedRequests[key] ?: requestScope.async(
                context = Dispatchers.IO,
                start = CoroutineStart.LAZY,
            ) {
                try {
                    loadDecodedImage(key, client)
                } finally {
                    synchronized(lock) { decodedRequests.remove(key) }
                }
            }.also { request ->
                decodedRequests[key] = request
                request.start()
            }
        }
        return deferred.await()
    }

    private suspend fun loadDecodedImage(
        key: CoverRequestKey,
        client: KoyomiApiClient,
    ): KoyomiCoverImageResult? {
        val diskBytes = runCatching { diskCache.read(key.resolvedUrl) }.getOrNull()
        if (diskBytes != null) {
            decode(diskBytes, key)?.let { image ->
                cacheInMemory(key, image)
                return KoyomiCoverImageResult(image, KoyomiCoverImageSource.Disk)
            }
            runCatching { diskCache.remove(key.resolvedUrl) }
        }

        val networkBytes = loadNetworkBytes(key.resolvedUrl, client) ?: return null
        val image = decode(networkBytes, key) ?: return null
        runCatching { diskCache.write(key.resolvedUrl, networkBytes) }
        cacheInMemory(key, image)
        return KoyomiCoverImageResult(image, KoyomiCoverImageSource.Network)
    }

    private suspend fun loadNetworkBytes(
        resolvedUrl: String,
        client: KoyomiApiClient,
    ): ByteArray? {
        val deferred = synchronized(lock) {
            networkRequests[resolvedUrl] ?: requestScope.async(
                context = Dispatchers.IO,
                start = CoroutineStart.LAZY,
            ) {
                try {
                    runCatching { client.getBytes(resolvedUrl) }.getOrNull()
                } finally {
                    synchronized(lock) { networkRequests.remove(resolvedUrl) }
                }
            }.also { request ->
                networkRequests[resolvedUrl] = request
                request.start()
            }
        }
        return deferred.await()
    }

    private suspend fun decode(bytes: ByteArray, key: CoverRequestKey): ImageBitmap? =
        withContext(Dispatchers.Default) {
            CoverBitmapDecoder.decode(
                bytes = bytes,
                targetWidthPx = key.targetWidthPx,
                targetHeightPx = key.targetHeightPx,
            )
        }

    private fun cacheInMemory(key: CoverRequestKey, image: ImageBitmap) {
        synchronized(lock) {
            memoryCache.put(key, image)?.let { replaced ->
                memoryCacheSizeBytes -= replaced.estimatedSizeBytes()
            }
            memoryCacheSizeBytes += image.estimatedSizeBytes()
            while (memoryCacheSizeBytes > MEMORY_CACHE_SIZE_BYTES && memoryCache.size > 1) {
                val eldest = memoryCache.entries.first()
                memoryCache.remove(eldest.key)
                memoryCacheSizeBytes -= eldest.value.estimatedSizeBytes()
            }
        }
    }

    private fun KoyomiCoverImageRequest.toKey(resolvedUrl: String) = CoverRequestKey(
        resolvedUrl = resolvedUrl,
        targetWidthPx = targetWidthPx.toCacheBucket(),
        targetHeightPx = targetHeightPx.toCacheBucket(),
    )

    private companion object {
        const val MEMORY_CACHE_SIZE_BYTES = 64L * 1024L * 1024L
        const val DISK_CACHE_SIZE_BYTES = 128L * 1024L * 1024L
    }
}

private data class CoverRequestKey(
    val resolvedUrl: String,
    val targetWidthPx: Int,
    val targetHeightPx: Int,
)

private fun Int.toCacheBucket(): Int {
    val positive = coerceAtLeast(1)
    return ((positive + 63) / 64) * 64
}

private fun ImageBitmap.estimatedSizeBytes(): Long = width.toLong() * height * 4L
