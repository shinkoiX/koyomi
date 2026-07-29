package app.koyomi.feature.reader

import org.junit.Assert.assertEquals
import org.junit.Test

class ChatGptActionsTest {
    @Test
    fun combinesTheConfiguredPromptAndFullSelection() {
        assertEquals(
            "Explain this passage\n\n  Keep selected spacing.  ",
            buildChatGptMessage(
                prompt = "  Explain this passage  ",
                content = "  Keep selected spacing.  ",
            ),
        )
    }

    @Test
    fun doesNotAddSeparatorsWhenEitherPartIsEmpty() {
        assertEquals("Selected text", buildChatGptMessage("", "Selected text"))
        assertEquals("Describe this image", buildChatGptMessage(" Describe this image ", ""))
    }
}
