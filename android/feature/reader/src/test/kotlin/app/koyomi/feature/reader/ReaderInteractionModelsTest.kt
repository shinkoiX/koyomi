package app.koyomi.feature.reader

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReaderInteractionModelsTest {
    @Test
    fun `uses thirty five thirty thirty five tap zones`() {
        assertEquals(ReaderTapZone.PreviousSide, readerTapZone(349f, 1_000f))
        assertEquals(ReaderTapZone.Center, readerTapZone(350f, 1_000f))
        assertEquals(ReaderTapZone.Center, readerTapZone(650f, 1_000f))
        assertEquals(ReaderTapZone.NextSide, readerTapZone(651f, 1_000f))
    }

    @Test
    fun `matches drag activation and commit thresholds`() {
        assertFalse(shouldStartReaderPageDrag(7f, 0f))
        assertFalse(shouldStartReaderPageDrag(20f, 18f))
        assertTrue(shouldStartReaderPageDrag(20f, 10f))
        assertFalse(shouldCommitReaderPageDrag(55f, 50f, 1_000f))
        assertTrue(shouldCommitReaderPageDrag(80f, 70f, 1_000f))
        assertTrue(shouldCommitReaderPageDrag(50f, 40f, 320f))
    }

    @Test
    fun `reserves single pointer movement for page dragging`() {
        assertFalse(
            shouldConsumeReaderTransform(
                pointerCount = 1,
                transformActive = false,
            ),
        )
        assertTrue(
            shouldConsumeReaderTransform(
                pointerCount = 2,
                transformActive = false,
            ),
        )
        assertTrue(
            shouldConsumeReaderTransform(
                pointerCount = 1,
                transformActive = true,
            ),
        )
    }

    @Test
    fun `progress track rounds to the nearest page and reverses visually`() {
        assertEquals(3, readerProgressIndexAt(0.26f, maxIndex = 10, reversed = false))
        assertEquals(7, readerProgressIndexAt(0.26f, maxIndex = 10, reversed = true))
        assertEquals(0, readerProgressIndexAt(-1f, maxIndex = 10, reversed = false))
        assertEquals(10, readerProgressIndexAt(2f, maxIndex = 10, reversed = false))
    }

    @Test
    fun `anchors zoom at centroid and clamps content to viewport`() {
        val zoomed = updateReaderZoom(
            state = ReaderZoomState(),
            viewportWidth = 1_000f,
            viewportHeight = 800f,
            centroidX = 250f,
            centroidY = 200f,
            zoomChange = 2f,
            panX = 0f,
            panY = 0f,
        )
        assertEquals(2f, zoomed.scale, 0.001f)
        assertEquals(-250f, zoomed.offsetX, 0.001f)
        assertEquals(-200f, zoomed.offsetY, 0.001f)

        val clamped = panReaderZoom(
            state = zoomed,
            viewportWidth = 1_000f,
            viewportHeight = 800f,
            deltaX = -2_000f,
            deltaY = 2_000f,
        )
        assertEquals(-1_000f, clamped.offsetX, 0.001f)
        assertEquals(0f, clamped.offsetY, 0.001f)
    }

    @Test
    fun `snaps shrinking zoom near identity`() {
        assertEquals(
            ReaderZoomState(),
            updateReaderZoom(
                state = ReaderZoomState(scale = 1.2f),
                viewportWidth = 1_000f,
                viewportHeight = 800f,
                centroidX = 500f,
                centroidY = 400f,
                zoomChange = 0.84f,
                panX = 0f,
                panY = 0f,
            ),
        )
    }
}
