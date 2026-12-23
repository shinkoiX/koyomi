package app.koyomi.core.designsystem

import org.junit.Assert.assertEquals
import org.junit.Test

class KoyomiBookCaptionTest {
    @Test
    fun `a number-only file gets the series title above volume zero`() {
        val info = VolumeInfo(0.0, null, null)
        val label = "Vol. ${info.number?.volumeText()}"
        val caption = bookCaptionText("第00巻", info, label, seriesTitle = "Series", detail = "152 pages")
        assertEquals(BookCaptionText("Series", "Vol. 0", "152 pages"), caption)
        assertEquals(BookCaptionText("Vol. 0"), bookCaptionText("第00巻", info, label, compact = true))
    }

    @Test
    fun `a long title leaves the fractional label and subtitle together on one line`() {
        val title = "Long book name ".repeat(12)
        val info = VolumeInfo(2.5, title, "Interlude")
        val label = "Vol. ${info.number?.volumeText()}"
        val caption = bookCaptionText(title, info, label, seriesTitle = "Series", detail = "152 pages")
        assertEquals(BookCaptionText(title, "Vol. 2.5 · Interlude"), caption)
        val strip = bookCaptionText(title, info, label, compact = true)
        assertEquals(BookCaptionText("Vol. 2.5", subtitle = "Interlude"), strip)
        assertEquals(BookCaptionText("Vol. 2.5", subtitle = title), bookCaptionText(title, info, label))
    }

    @Test
    fun `duplicate names are suppressed and extras keep their own title`() {
        val info = VolumeInfo(1.0, "Spring", "Spring")
        val caption = bookCaptionText("Spring", info, "Vol. 1", seriesTitle = "Spring")
        assertEquals(BookCaptionText("Spring", "Vol. 1"), caption)
        val extra = bookCaptionText("Extra", null, null, seriesTitle = "Series")
        assertEquals(BookCaptionText("Extra"), extra)
    }
}
