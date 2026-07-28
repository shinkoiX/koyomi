package app.koyomi.core.designsystem

import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.ImageBitmap

fun interface KoyomiCoverImageLoader {
    suspend fun load(coverUrl: String): ImageBitmap?
}

val LocalKoyomiCoverImageLoader = staticCompositionLocalOf<KoyomiCoverImageLoader?> { null }
