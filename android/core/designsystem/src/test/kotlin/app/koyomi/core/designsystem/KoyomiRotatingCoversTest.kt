package app.koyomi.core.designsystem

import org.junit.Assert.assertEquals
import org.junit.Test

class KoyomiRotatingCoversTest {
    @Test
    fun deduplicatesRealCoversAndPreservesTheirPalette() {
        val candidates = rotatingCoverCandidates(
            coverUrls = listOf("one", "one", "two"),
            palettes = listOf(
                KoyomiCoverPalette.Forest,
                KoyomiCoverPalette.Rose,
                KoyomiCoverPalette.Ink,
            ),
        )

        assertEquals(listOf("one", "two"), candidates.map(RotatingCover::url))
        assertEquals(KoyomiCoverPalette.Forest, candidates.first().palette)
        assertEquals(KoyomiCoverPalette.Ink, candidates.last().palette)
    }

    @Test
    fun repeatsAShortRoundToFillTheTwoByTwoGrid() {
        val covers = listOf(
            RotatingCover("one", KoyomiCoverPalette.Forest),
            RotatingCover("two", KoyomiCoverPalette.Ink),
        )

        assertEquals(
            listOf("one", "two", "one", "two"),
            fillCoverRound(covers).map(RotatingCover::url),
        )
    }
}
