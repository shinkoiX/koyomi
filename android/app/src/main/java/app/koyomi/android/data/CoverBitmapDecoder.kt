package app.koyomi.android.data

import android.graphics.BitmapFactory
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap

internal object CoverBitmapDecoder {
    fun decode(
        bytes: ByteArray,
        targetWidthPx: Int,
        targetHeightPx: Int,
    ): ImageBitmap? {
        val bounds = BitmapFactory.Options().apply {
            inJustDecodeBounds = true
        }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

        val options = BitmapFactory.Options().apply {
            inSampleSize = calculateCoverInSampleSize(
                sourceWidth = bounds.outWidth,
                sourceHeight = bounds.outHeight,
                targetWidth = targetWidthPx,
                targetHeight = targetHeightPx,
            )
        }
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)?.asImageBitmap()
    }
}

internal fun calculateCoverInSampleSize(
    sourceWidth: Int,
    sourceHeight: Int,
    targetWidth: Int,
    targetHeight: Int,
): Int {
    val requestedWidth = targetWidth.coerceAtLeast(1)
    val requestedHeight = targetHeight.coerceAtLeast(1)
    var sampleSize = 1

    while (
        sourceWidth / (sampleSize * 2) >= requestedWidth &&
        sourceHeight / (sampleSize * 2) >= requestedHeight
    ) {
        sampleSize *= 2
    }
    return sampleSize
}
