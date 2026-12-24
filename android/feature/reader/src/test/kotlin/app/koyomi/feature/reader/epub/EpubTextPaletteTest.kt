package app.koyomi.feature.reader.epub

import app.koyomi.shared.reader.ReaderBackgroundColor
import app.koyomi.shared.reader.ReaderTextColor
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

class EpubTextPaletteTest {
    @Test
    fun readerSwatchesMatchTheRenderedColors() {
        val dark = ReaderBackgroundColor.Dark.textPalette()
        assertEquals(ReaderTextColor.White, dark.selected(ReaderTextColor.Primary))
        for (background in listOf(ReaderBackgroundColor.Light, ReaderBackgroundColor.Warm)) {
            val light = background.textPalette()
            assertEquals(ReaderTextColor.Primary, light.selected(ReaderTextColor.White))
            for (color in ReaderTextColor.entries) {
                assertEquals(light.color(light.selected(color)), light.color(color))
                assertEquals(dark.color(dark.selected(color)), dark.color(color))
                assertNotEquals(light.color(color), dark.color(color))
            }
        }
    }
}
