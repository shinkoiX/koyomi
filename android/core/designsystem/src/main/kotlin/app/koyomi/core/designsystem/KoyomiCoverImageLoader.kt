package app.koyomi.core.designsystem

import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.ImageBitmap

data class KoyomiCoverImageRequest(
    val coverUrl: String,
    val targetWidthPx: Int,
    val targetHeightPx: Int,
)

enum class KoyomiCoverImageSource {
    Memory,
    Disk,
    Network,
}

data class KoyomiCoverImageResult(
    val image: ImageBitmap,
    val source: KoyomiCoverImageSource,
)

interface KoyomiCoverImageLoader {
    fun peek(request: KoyomiCoverImageRequest): KoyomiCoverImageResult?

    suspend fun load(request: KoyomiCoverImageRequest): KoyomiCoverImageResult?
}

val LocalKoyomiCoverImageLoader = staticCompositionLocalOf<KoyomiCoverImageLoader?> { null }
