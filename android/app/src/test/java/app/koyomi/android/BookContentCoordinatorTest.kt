package app.koyomi.android

import app.koyomi.feature.catalog.CatalogChapter
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class BookContentCoordinatorTest {
    @Test
    fun openingAVolumeSetsTheDetailRootAndOnlySiblingSelectionsPushHistory() = runTest {
        var state = BookContentUiState()
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = {
                BookContentUiState(
                    chapters = (1..4).map { chapter("volume-$it", it - 1) },
                    currentVolumeId = "volume-2",
                )
            },
            updateVolumeCompletion = { _, _, _, _ -> error("Browsing must not change completion") },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { state = it },
        )
        coordinator.load("series")
        testScheduler.runCurrent()
        coordinator.openVolume("volume-3")
        assertEquals("volume-3", state.selectedVolumeId)
        assertEquals("volume-2", state.currentVolumeId)
        coordinator.selectVolume("volume-4")
        assertEquals("volume-4", state.selectedVolumeId)
        assertTrue(coordinator.previousVolume())
        assertEquals("volume-3", state.selectedVolumeId)
        assertFalse(coordinator.previousVolume())
        coordinator.openVolume("volume-1")
        assertFalse(coordinator.previousVolume())
    }

    @Test
    fun loadsRealContentsAndPublishesLoadingState() = runTest {
        var state = BookContentUiState()
        val loadGate = CompletableDeferred<Unit>()
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = {
                loadGate.await()
                BookContentUiState(chapters = listOf(chapter("chapter-1", 0)))
            },
            updateVolumeCompletion = { _, _, _, _ -> },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { state = it },
        )

        coordinator.load("book-1")
        runCurrent()
        assertEquals("book-1", state.bookId)
        assertTrue(state.isLoading)

        loadGate.complete(Unit)
        advanceUntilIdle()

        assertEquals(listOf("chapter-1"), state.chapters.map(CatalogChapter::id))
        assertFalse(state.isLoading)
    }

    @Test
    fun optimisticallyUpdatesAndRestoresVolumeCompletion() = runTest {
        var state = BookContentUiState()
        val original = listOf(chapter("volume-1", 0), chapter("volume-2", 1))
        val updateGate = CompletableDeferred<Unit>()
        var updateCount = 0
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = { BookContentUiState(chapters = original) },
            updateVolumeCompletion = { _, _, _, _ ->
                updateGate.await()
                updateCount += 1
                error("offline")
            },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { state = it },
        )

        coordinator.load("book-1")
        advanceUntilIdle()
        coordinator.updateVolumeCompletion("volume-2", completed = true, through = true)
        runCurrent()

        assertTrue(state.chapters.all(CatalogChapter::isCompleted))
        assertTrue(state.isMutationPending)

        updateGate.complete(Unit)
        advanceUntilIdle()

        assertEquals(1, updateCount)
        assertTrue(state.chapters.none(CatalogChapter::isCompleted))
        assertFalse(state.isMutationPending)
    }

    @Test
    fun keepsVolumesVisibleWhileRefreshingCompletion() = runTest {
        val original = listOf(chapter("volume-1", 0), chapter("volume-2", 1))
        val refreshed = CompletableDeferred<List<CatalogChapter>>()
        val published = mutableListOf<BookContentUiState>()
        var updated = false
        val coordinator = BookContentCoordinator(
            scope = this,
            loadChapters = { BookContentUiState(chapters = if (updated) refreshed.await() else original) },
            updateVolumeCompletion = { _, _, _, _ -> updated = true },
            refreshCatalog = {},
            onMessage = {},
            onStateChange = { published.add(it) },
        )

        coordinator.load("book-1")
        testScheduler.runCurrent()
        published.clear()
        coordinator.updateVolumeCompletion("volume-2", completed = true, through = true)
        testScheduler.runCurrent()

        assertTrue(published.last().isMutationPending)
        assertTrue(published.last().chapters.all(CatalogChapter::isCompleted))

        refreshed.complete(original.map { it.copy(isCompleted = true, pageCount = 12) })
        testScheduler.runCurrent()
        assertTrue(published.all { !it.isLoading && it.chapters.size == 2 })
        assertFalse(published.last().isMutationPending)
        assertEquals(12, published.last().chapters.last().pageCount)
    }

    @Test
    fun exposesARecoverableLoadError() = runTest {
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
        advanceUntilIdle()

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
