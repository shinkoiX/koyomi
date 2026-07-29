package app.koyomi.feature.reader.epub

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class EpubReaderViewModelTest {
    @Test
    fun startsWithoutFixtureContentAndPublishesTheServerChapter() {
        val viewModel = EpubReaderViewModel()

        assertEquals("", viewModel.state.value.title)
        assertNull(viewModel.state.value.paragraphs)

        viewModel.setPublication(
            EpubPublication(
                title = "Book",
                author = "Author",
                chapterTitle = "Chapter 2",
                contentRevision = "revision-1",
                paragraphs = listOf("First", "Second"),
            ),
        )

        assertEquals("Book", viewModel.state.value.title)
        assertEquals("Chapter 2", viewModel.state.value.chapterTitle)
        assertEquals(listOf("First", "Second"), viewModel.state.value.paragraphs)
        assertEquals(2, viewModel.state.value.paragraphCount)
    }
}
