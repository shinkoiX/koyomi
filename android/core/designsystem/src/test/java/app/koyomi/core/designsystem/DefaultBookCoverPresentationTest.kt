package app.koyomi.core.designsystem

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DefaultBookCoverPresentationTest {
    @Test
    fun `palette follows web stable unicode code point hash`() {
        assertEquals(KoyomiCoverPalette.Walnut, defaultBookCoverPalette(""))
        assertEquals(KoyomiCoverPalette.Forest, defaultBookCoverPalette("A"))
        assertEquals(KoyomiCoverPalette.Indigo, defaultBookCoverPalette("The Left Hand of Darkness"))
        assertEquals(KoyomiCoverPalette.Rose, defaultBookCoverPalette("A😀B"))
    }

    @Test
    fun `presentation preserves paired punctuation and uppercases english`() {
        val presentation = createDefaultBookCoverPresentation("the “left hand”: darkness")

        assertEquals(listOf("THE", "“LEFT", "HAND”:", "DARKNESS"), presentation.titleLines)
        assertTrue(presentation.estimatedLineCount >= presentation.titleLines.size)
    }

    @Test
    fun `font size honors width height and estimated columns`() {
        assertEquals(38f, defaultCoverTitleFontSize(100f, 100f, 1))
        assertEquals(15f, defaultCoverTitleFontSize(100f, 100f, 4))
    }
}
