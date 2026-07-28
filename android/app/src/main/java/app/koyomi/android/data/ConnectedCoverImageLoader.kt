package app.koyomi.android.data

import android.graphics.BitmapFactory
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import app.koyomi.core.designsystem.KoyomiCoverImageLoader
import app.koyomi.shared.network.KoyomiApiClient
import java.util.LinkedHashMap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

internal class ConnectedCoverImageLoader(
    private val apiClient: () -> KoyomiApiClient?,
) : KoyomiCoverImageLoader {
    private val cache = LinkedHashMap<String, ImageBitmap>(CACHE_CAPACITY, 0.75f, true)
    private val cacheMutex = Mutex()

    override suspend fun load(coverUrl: String): ImageBitmap? {
        val client = apiClient() ?: return null
        val resolvedUrl = client.resolveUrl(coverUrl)
        cacheMutex.withLock { cache[resolvedUrl] }?.let { return it }

        val image = runCatching {
            val bytes = client.getBytes(resolvedUrl)
            withContext(Dispatchers.Default) {
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
            }
        }.getOrNull() ?: return null

        cacheMutex.withLock {
            cache[resolvedUrl] = image
            while (cache.size > CACHE_CAPACITY) {
                cache.remove(cache.entries.first().key)
            }
        }
        return image
    }

    private companion object {
        const val CACHE_CAPACITY = 96
    }
}
