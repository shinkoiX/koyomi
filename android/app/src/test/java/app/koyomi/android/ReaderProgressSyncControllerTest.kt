package app.koyomi.android

import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ReaderProgressSyncControllerTest {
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
