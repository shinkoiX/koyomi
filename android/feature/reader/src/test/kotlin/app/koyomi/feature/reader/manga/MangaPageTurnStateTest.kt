package app.koyomi.feature.reader.manga

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MangaPageTurnStateTest {
    @Test
    fun resolveMangaTrackTranslationXSnapsToPhysicalPixelsAndGuardsNonFiniteValues() {
        assertEquals(257f, resolveMangaTrackTranslationX(257.2f), 0f)
        assertEquals(258f, resolveMangaTrackTranslationX(257.5f), 0f)
        assertEquals(-309f, resolveMangaTrackTranslationX(-308.6f), 0f)
        assertEquals(0f, resolveMangaTrackTranslationX(-0.4f), 0f)
        assertEquals(0f, resolveMangaTrackTranslationX(Float.NaN), 0f)
        assertEquals(0f, resolveMangaTrackTranslationX(Float.POSITIVE_INFINITY), 0f)
        assertEquals(0f, resolveMangaTrackTranslationX(Float.NEGATIVE_INFINITY), 0f)
    }

    @Test
    fun resolveMangaVisualBaseIndexFallsBackWhenOverrideExceedsCurrentVolumeBounds() {
        assertEquals(
            0,
            resolveMangaVisualBaseIndex(
                spreadIndex = 0,
                spreadCount = 15,
                transitionActive = false,
                transitionBaseIndex = 0,
                gestureActive = false,
                gestureBaseIndex = 0,
                visualBaseIndexOverride = 19,
            ),
        )
        assertEquals(
            0,
            resolveMangaVisualBaseIndex(
                spreadIndex = 0,
                spreadCount = 172,
                transitionActive = false,
                transitionBaseIndex = 0,
                gestureActive = false,
                gestureBaseIndex = 0,
                visualBaseIndexOverride = 172,
            ),
        )
    }

    @Test
    fun resolveMangaVisualBaseIndexUsesValidActiveOrOverrideIndexAndHandlesEmptySpreads() {
        assertEquals(
            7,
            resolveMangaVisualBaseIndex(
                spreadIndex = 6,
                spreadCount = 15,
                transitionActive = false,
                transitionBaseIndex = 0,
                gestureActive = false,
                gestureBaseIndex = 0,
                visualBaseIndexOverride = 7,
            ),
        )
        assertEquals(
            4,
            resolveMangaVisualBaseIndex(
                spreadIndex = 3,
                spreadCount = 15,
                transitionActive = true,
                transitionBaseIndex = 4,
                gestureActive = true,
                gestureBaseIndex = 5,
                visualBaseIndexOverride = 6,
            ),
        )
        assertEquals(
            0,
            resolveMangaVisualBaseIndex(
                spreadIndex = 0,
                spreadCount = 15,
                transitionActive = true,
                transitionBaseIndex = 20,
                gestureActive = false,
                gestureBaseIndex = 0,
                visualBaseIndexOverride = null,
            ),
        )
        assertEquals(
            0,
            resolveMangaVisualBaseIndex(
                spreadIndex = 3,
                spreadCount = 0,
                transitionActive = false,
                transitionBaseIndex = 0,
                gestureActive = false,
                gestureBaseIndex = 0,
                visualBaseIndexOverride = 1,
            ),
        )
    }

    @Test
    fun shouldClearVisualBaseIndexOverrideClearsMatchedOrOutOfBoundsIdleOverrides() {
        assertTrue(
            shouldClearVisualBaseIndexOverride(
                visualBaseIndexOverride = 5,
                spreadIndex = 5,
                spreadCount = 15,
                gestureActive = false,
                transitionActive = false,
            ),
        )
        assertTrue(
            shouldClearVisualBaseIndexOverride(
                visualBaseIndexOverride = 172,
                spreadIndex = 0,
                spreadCount = 172,
                gestureActive = false,
                transitionActive = false,
            ),
        )
        assertFalse(
            shouldClearVisualBaseIndexOverride(
                visualBaseIndexOverride = 172,
                spreadIndex = 0,
                spreadCount = 172,
                gestureActive = true,
                transitionActive = false,
            ),
        )
        assertFalse(
            shouldClearVisualBaseIndexOverride(
                visualBaseIndexOverride = 7,
                spreadIndex = 6,
                spreadCount = 15,
                gestureActive = false,
                transitionActive = false,
            ),
        )
    }
}
