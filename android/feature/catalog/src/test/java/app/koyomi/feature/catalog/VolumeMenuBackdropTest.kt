package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.KoyomiRatios
import org.junit.Assert.assertEquals
import org.junit.Test

class VolumeMenuBackdropTest {
    private val filter = volumeMenuColorMatrix()

    private fun channel(row: Int, r: Float, g: Float, b: Float): Float =
        filter[row, 0] * r + filter[row, 1] * g + filter[row, 2] * b + filter[row, 4]

    @Test
    fun whiteStaysWhiteAndCoverColorsBecomeNeutral() {
        val red = channel(0, 255f, 0f, 0f)
        for (row in 0..2) {
            assertEquals(255f, channel(row, 255f, 255f, 255f), 0.001f)
            assertEquals(red, channel(row, 255f, 0f, 0f), 0.001f)
        }
    }

    @Test
    fun darkBackgroundIsMoreVisibleInListThanGrid() {
        val dark = channel(0, 0f, 0f, 0f)
        fun onWhite(opacity: Float) = 255f * opacity + dark * (1 - opacity)
        assertEquals(223.34f, onWhite(KoyomiRatios.VolumeMenuListOpacity), 0.01f)
        assertEquals(242.34f, onWhite(KoyomiRatios.VolumeMenuGridOpacity), 0.01f)
    }
}
