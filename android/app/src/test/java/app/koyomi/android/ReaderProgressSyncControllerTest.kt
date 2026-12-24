package app.koyomi.android

import app.koyomi.shared.network.KoyomiApiException
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ReaderProgressSyncControllerTest {
    @Test
    fun waitsForTheTerminalWriteEvenWhenThePreviousOneIsInFlight() = runTest {
        val gate = CompletableDeferred<Unit>()
        val sent = mutableListOf<Int>()
        var fail = false
        val sync = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { null },
            saveReadingProgress = { saved, _ ->
                if (fail) error("offline")
                sent.add(saved.anchorIndex)
                if (sent.size == 1) gate.await()
                saved
            },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { null },
            showSuggestion = {},
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 0,
        )
        val last = position(10, null)
        sync.switchBook(last.bookId)
        sync.update(position(9, null))
        runCurrent()
        val finish = async { sync.finishBook(last) }
        runCurrent()
        assertEquals(false, finish.isCompleted)
        gate.complete(Unit)
        assertEquals(true, finish.await())
        assertEquals(listOf(9, 10), sent)
        fail = true
        assertEquals(false, sync.finishBook(last))
        sync.switchBook("another")
        assertEquals(false, sync.finishBook(last))
    }

    @Test
    fun refreshesCatalogOnceWhenTheLastSaveFinishedBeforeLeaving() = runTest {
        val local = position(anchorIndex = 3, updatedAt = null)
        var refreshes = 0
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { null },
            saveReadingProgress = { saved, _ -> saved },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { null },
            showSuggestion = {},
            onSavedPosition = { true },
            onProgressProjectionChanged = { refreshes++ },
            saveDelayMillis = 0,
        )
        controller.switchBook(local.bookId)
        controller.update(local)
        runCurrent()
        assertEquals(0, refreshes)
        controller.flush()
        controller.flush()
        runCurrent()
        assertEquals(1, refreshes)
    }

    @Test
    fun stopsReplayingAnOutdatedRevisionWhenNoServerPositionIsVisible() = runTest {
        val local = position(anchorIndex = 6, updatedAt = null)
        val attempts = mutableListOf<String?>()
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { null },
            saveReadingProgress = { _, version ->
                attempts.add(version)
                if (attempts.size > 2) error("Repeated conflict")
                throw KoyomiApiException(409, "Content changed")
            },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { null },
            showSuggestion = {},
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 0,
        )
        controller.switchBook(local.bookId)
        controller.restoreBaseline(null, "previous")
        controller.update(local)
        runCurrent()

        assertEquals(listOf("previous", null), attempts)
        assertEquals(local, controller.latestPosition)
    }

    @Test
    fun keepsOfflinePositionUsingTheNewRemoteVersion() = runTest {
        val local = position(anchorIndex = 6, updatedAt = null)
        val remote = position(
            anchorIndex = 9,
            updatedAt = "2026-08-13T09:00:00.000Z",
        )
        var suggestion: ReaderPosition? = null
        var savedPosition: ReaderPosition? = null
        var expectedUpdatedAt: String? = null
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { remote },
            saveReadingProgress = { position, expectedVersion ->
                savedPosition = position
                expectedUpdatedAt = expectedVersion
                position.copy(updatedAt = "2026-08-13T09:01:00.000Z")
            },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { suggestion },
            showSuggestion = { suggestion = it },
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 800,
        )
        controller.switchBook(local.bookId)
        controller.restoreBaseline(local, "2026-08-13T08:00:00.000Z")

        controller.refresh(local.bookId, local.contentRevision, local)
        runCurrent()

        assertEquals(remote, suggestion)

        controller.keepLocalPosition(local)
        runCurrent()

        assertNull(suggestion)
        assertEquals(local, savedPosition)
        assertEquals(remote.updatedAt, expectedUpdatedAt)
    }

    @Test
    fun uploadsOfflinePositionWhenTheServerVersionDidNotAdvance() = runTest {
        val remote = position(
            anchorIndex = 4,
            updatedAt = "2026-08-13T08:00:00.000Z",
        )
        val local = position(anchorIndex = 7, updatedAt = null)
        var suggestion: ReaderPosition? = null
        var savedPosition: ReaderPosition? = null
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { remote },
            saveReadingProgress = { position, _ ->
                savedPosition = position
                position
            },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { suggestion },
            showSuggestion = { suggestion = it },
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 800,
        )
        controller.switchBook(local.bookId)
        controller.restoreBaseline(local, remote.updatedAt)

        controller.refresh(local.bookId, local.contentRevision, local)
        runCurrent()

        assertNull(suggestion)
        assertEquals(local, savedPosition)
    }

    @Test
    fun silentlyAdoptsNewerServerVersionWhenLocationOnlyDiffersByLayoutOffsetJitter() = runTest {
        val local = position(anchorIndex = 4, updatedAt = null).copy(
            anchorOffsetPx = 12.6f,
            contentProgress = 0.402f,
            bookProgress = 0.201f,
        )
        val remote = position(
            anchorIndex = 4,
            updatedAt = "2026-08-13T09:00:00.000Z",
        ).copy(
            anchorOffsetPx = 0f,
            contentProgress = 0.4f,
            bookProgress = 0.2f,
        )
        var suggestion: ReaderPosition? = null
        var persistedUpdatedAt: String? = null
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { remote },
            saveReadingProgress = { position, _ -> position },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, updatedAt -> persistedUpdatedAt = updatedAt },
            currentSuggestion = { suggestion },
            showSuggestion = { suggestion = it },
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 800,
        )
        controller.switchBook(local.bookId)
        controller.restoreBaseline(local, "2026-08-13T08:00:00.000Z")

        controller.refresh(local.bookId, local.contentRevision, local)
        runCurrent()

        assertNull(suggestion)
        assertEquals(remote.updatedAt, controller.serverUpdatedAt)
        assertEquals(remote.updatedAt, persistedUpdatedAt)
    }

    @Test
    fun preservesServerVersionWhenRestoringBaselineWithoutTimestamp() = runTest {
        val local = position(anchorIndex = 4, updatedAt = null)
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { null },
            saveReadingProgress = { position, _ -> position },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { null },
            showSuggestion = {},
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 800,
        )
        controller.switchBook(local.bookId)
        controller.restoreBaseline(local, "2026-08-13T08:00:00.000Z")
        controller.restoreBaseline(local, null)

        assertEquals("2026-08-13T08:00:00.000Z", controller.serverUpdatedAt)
    }

    @Test
    fun doesNotPromptForOldServerProgressWhenOpeningExplicitChapter() = runTest {
        val remote = position(
            anchorIndex = 1,
            updatedAt = "2026-08-13T08:00:00.000Z",
        ).copy(contentId = "chapter-1")
        val explicitChapterPosition = position(
            anchorIndex = 3,
            updatedAt = null,
        ).copy(contentId = "chapter-5")
        var suggestion: ReaderPosition? = null
        var savedPosition: ReaderPosition? = null
        var expectedUpdatedAt: String? = null
        val controller = ReaderProgressSyncController(
            scope = this,
            loadReadingProgress = { remote },
            saveReadingProgress = { position, expectedVersion ->
                savedPosition = position
                expectedUpdatedAt = expectedVersion
                position.copy(updatedAt = "2026-08-13T09:00:00.000Z")
            },
            scheduleLocalPosition = { _, _ -> },
            persistLocalPosition = { _, _ -> },
            currentSuggestion = { suggestion },
            showSuggestion = { suggestion = it },
            onSavedPosition = { true },
            onProgressProjectionChanged = {},
            saveDelayMillis = 0,
        )
        controller.switchBook(explicitChapterPosition.bookId, explicitContentTarget = true)
        controller.update(explicitChapterPosition)
        runCurrent()

        assertNull(suggestion)
        assertEquals(explicitChapterPosition, savedPosition)
        assertEquals(remote.updatedAt, expectedUpdatedAt)
    }
}

private fun position(anchorIndex: Int, updatedAt: String?) = ReaderPosition(
    bookId = "book-1",
    contentId = "chapter-2",
    contentTitle = "Chapter 2",
    contentRevision = "revision-1",
    anchorIndex = anchorIndex,
    anchorOffsetPx = 12f,
    contentProgress = anchorIndex / 10f,
    bookProgress = anchorIndex / 20f,
    updatedAt = updatedAt,
)
