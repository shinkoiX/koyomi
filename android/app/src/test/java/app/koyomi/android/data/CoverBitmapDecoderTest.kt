package app.koyomi.android.data

import org.junit.Assert.assertEquals
import org.junit.Test

class CoverBitmapDecoderTest {
    @Test
    fun `uses largest power of two that still covers target size`() {
        assertEquals(
            4,
            calculateCoverInSampleSize(
                sourceWidth = 480,
                sourceHeight = 720,
                targetWidth = 120,
                targetHeight = 180,
            ),
        )
    }

    @Test
    fun `does not undershoot either target dimension`() {
        assertEquals(
            2,
            calculateCoverInSampleSize(
                sourceWidth = 480,
                sourceHeight = 720,
                targetWidth = 121,
                targetHeight = 181,
            ),
        )
    }

    @Test
    fun `keeps original size when target is larger`() {
        assertEquals(
            1,
            calculateCoverInSampleSize(
                sourceWidth = 480,
                sourceHeight = 720,
                targetWidth = 960,
                targetHeight = 1_440,
            ),
        )
    }
}
