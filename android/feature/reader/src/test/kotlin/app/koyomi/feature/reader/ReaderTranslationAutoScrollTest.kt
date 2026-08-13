package app.koyomi.feature.reader

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReaderTranslationAutoScrollTest {
    @Test
    fun followsOutputUntilTheUserScrolls() {
        val model = ReaderTranslationAutoFollowModel()

        model.onTranslationChanged(textLength = 20, isStreaming = true)
        assertTrue(model.isEnabled)

        model.onUserScroll()
        model.onTranslationChanged(textLength = 40, isStreaming = true)
        assertFalse(model.isEnabled)
    }

    @Test
    fun followsAgainWhenANewTranslationStarts() {
        val model = ReaderTranslationAutoFollowModel()
        model.onTranslationChanged(textLength = 40, isStreaming = true)
        model.onUserScroll()

        model.onTranslationChanged(textLength = 0, isStreaming = true)

        assertTrue(model.isEnabled)
    }
}
