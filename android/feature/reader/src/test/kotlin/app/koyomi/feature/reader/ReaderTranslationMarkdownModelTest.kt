package app.koyomi.feature.reader

import org.junit.Assert.assertEquals
import org.junit.Test

class ReaderTranslationMarkdownModelTest {
    @Test
    fun keepsCompletedBlocksStableWhileTheTailGrows() {
        val first = splitReaderTranslationMarkdownChunks("## Heading\n\nStreaming")
        val second = splitReaderTranslationMarkdownChunks("## Heading\n\nStreaming text")

        assertEquals(ReaderTranslationMarkdownChunk(0, "## Heading", true), first[0])
        assertEquals(first[0], second[0])
        assertEquals(ReaderTranslationMarkdownChunk(12, "Streaming text", false), second[1])
    }

    @Test
    fun doesNotSplitBlankLinesInsideCodeFences() {
        assertEquals(
            listOf(
                ReaderTranslationMarkdownChunk(
                    startOffset = 0,
                    text = "```kotlin\nval first = 1\n\nval second = 2\n```",
                    isComplete = true,
                ),
                ReaderTranslationMarkdownChunk(
                    startOffset = 45,
                    text = "Paragraph",
                    isComplete = false,
                ),
            ),
            splitReaderTranslationMarkdownChunks(
                "```kotlin\nval first = 1\n\nval second = 2\n```\n\nParagraph",
            ),
        )
    }

    @Test
    fun handlesTextEndingWithNewlines() {
        assertEquals(
            listOf(ReaderTranslationMarkdownChunk(0, "Paragraph", true)),
            splitReaderTranslationMarkdownChunks("Paragraph\n\n"),
        )
    }
}
