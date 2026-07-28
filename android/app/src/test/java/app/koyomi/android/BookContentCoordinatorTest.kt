package app.koyomi.android

import app.koyomi.feature.catalog.CatalogChapter
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BookContentCoordinatorTest {
    @Test
    fun loadsRealContentsAndPublishesLoadingState() = runBlocking {
        var state = BookContentUiState()
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = {
                delay(1)
                listOf(chapter("chapter-1", 0))
            },
            updateVolumeCompletion = { _, _, _, _ -> },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { state = it },
        )

        coordinator.load("book-1")
        assertEquals("book-1", state.bookId)
        assertTrue(state.isLoading)

        delay(10)

        assertEquals(listOf("chapter-1"), state.chapters.map(CatalogChapter::id))
        assertFalse(state.isLoading)
    }

    @Test
    fun optimisticallyUpdatesAndRestoresVolumeCompletion() = runBlocking {
        var state = BookContentUiState()
        val original = listOf(chapter("volume-1", 0), chapter("volume-2", 1))
        var updateCount = 0
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = { original },
            updateVolumeCompletion = { _, _, _, _ ->
                updateCount += 1
                error("offline")
            },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { state = it },
        )

        coordinator.load("book-1")
        delay(1)
        coordinator.updateVolumeCompletion("volume-2", completed = true, through = true)

        assertTrue(state.chapters.all(CatalogChapter::isCompleted))
        assertTrue(state.isMutationPending)

        delay(1)

        assertEquals(1, updateCount)
        assertTrue(state.chapters.none(CatalogChapter::isCompleted))
        assertFalse(state.isMutationPending)
    }

    @Test
    fun exposesARecoverableLoadError() = runBlocking {
        var state = BookContentUiState()
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = { error("offline") },
            updateVolumeCompletion = { _, _, _, _ -> },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { state = it },
        )

        coordinator.load("book-1")
        delay(1)

        assertEquals("Contents could not be loaded.", state.error)
        assertFalse(state.isLoading)
    }

    private fun chapter(id: String, order: Int) = CatalogChapter(
        id = id,
        title = id,
        majorTitle = null,
        order = order,
        pageCount = null,
        coverThumbnailUrl = "",
        isCompleted = false,
    )
}
