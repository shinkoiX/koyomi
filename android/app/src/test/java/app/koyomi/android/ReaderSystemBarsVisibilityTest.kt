package app.koyomi.android

import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderSystemBarsVisibilityTest {
    @Test
    fun `reader starts immersive with both system bars hidden`() {
        assertEquals(
            ReaderSystemBarsVisibility(
                statusBarVisible = false,
                navigationBarVisible = false,
            ),
            readerSystemBarsVisibility(
                isReaderDestination = true,
                chromeVisible = false,
            ),
        )
    }

    @Test
    fun `reader chrome reveals only the status bar`() {
        assertEquals(
            ReaderSystemBarsVisibility(
                statusBarVisible = true,
                navigationBarVisible = false,
            ),
            readerSystemBarsVisibility(
                isReaderDestination = true,
                chromeVisible = true,
            ),
        )
    }

    @Test
    fun `leaving the reader restores both system bars`() {
        assertEquals(
            ReaderSystemBarsVisibility(
                statusBarVisible = true,
                navigationBarVisible = true,
            ),
            readerSystemBarsVisibility(
                isReaderDestination = false,
                chromeVisible = false,
            ),
        )
    }
}
