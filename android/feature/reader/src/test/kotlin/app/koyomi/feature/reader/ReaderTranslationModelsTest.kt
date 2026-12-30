package app.koyomi.feature.reader

import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.MangaTranslationTarget
import app.koyomi.shared.reader.ReaderTranslationRequest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ReaderTranslationModelsTest {
    @Test
    fun buildsDeterministicTargetKeysAndReadableLabels() {
        val mangaRequest = ReaderTranslationRequest(
            bookId = "book-1",
            mangaImage = MangaTranslationTarget(
                doublePageIncludesCover = false,
                pageIndex = 49,
                pageLayout = MangaResolvedPageLayout.Single,
                pageTurnDirection = MangaReadingDirection.RightToLeft,
                volumeId = "vol-10",
            ),
            selectedText = "",
        )
        val longTextRequest = ReaderTranslationRequest(
            bookId = "book-2",
            selectedText = "  静かな夜明けの光が薄いカーテンを通り抜け、窓辺の机を照らしていた  ",
        )

        assertEquals(
            "manga:book-1:vol-10:49:Single:RightToLeft:nocover",
            buildReaderTranslationTargetKey(mangaRequest),
        )
        assertEquals("Page 50", formatReaderTranslationTaskLabel(mangaRequest))
        assertEquals(
            "静かな夜明けの光が薄いカーテンを通り抜け、窓…",
            formatReaderTranslationTaskLabel(longTextRequest),
        )
        assertEquals(
            "Translation",
            formatReaderTranslationTaskLabel(ReaderTranslationRequest(selectedText = "   ")),
        )
    }

    @Test
    fun formatsElapsedTimeAndCloseRemovalPolicy() {
        assertEquals("4.3s", formatReaderTranslationElapsed(4_260L))
        assertEquals("0.0s", formatReaderTranslationElapsed(-10L))

        assertFalse(shouldRemoveTranslationTaskOnDialogClose(ReaderTranslationTaskStatus.Streaming))
        assertTrue(shouldRemoveTranslationTaskOnDialogClose(ReaderTranslationTaskStatus.Ready))
        assertTrue(shouldRemoveTranslationTaskOnDialogClose(ReaderTranslationTaskStatus.Error))
    }

    @Test
    fun clampsDraggedRailTopWithinViewportBounds() {
        assertEquals(240f, clampReaderTranslationRailTopPx(240.4f, 90f, 844f, 16f, 20f))
        assertEquals(16f, clampReaderTranslationRailTopPx(-40f, 90f, 844f, 16f, 20f))
        assertEquals(734f, clampReaderTranslationRailTopPx(900f, 90f, 844f, 16f, 20f))
        assertEquals(16f, clampReaderTranslationRailTopPx(Float.NaN, 90f, 844f, 16f, 20f))
    }

    @Test
    fun evictsOldestFinishedTasksWhileProtectingStreamingAndOpenTasks() {
        val tasks = listOf(
            sampleTask(id = "oldest-ready-open", status = ReaderTranslationTaskStatus.Ready),
            sampleTask(id = "old-stream", status = ReaderTranslationTaskStatus.Streaming),
            sampleTask(id = "mid-ready", status = ReaderTranslationTaskStatus.Ready),
            sampleTask(id = "newest-stream", status = ReaderTranslationTaskStatus.Streaming),
        )

        val trimmed = trimReaderTranslationTasks(
            tasks = tasks,
            maxTasks = 3,
            protectedTaskId = "oldest-ready-open",
        )

        assertEquals(listOf("mid-ready"), trimmed.evictedIds)
        assertEquals(
            listOf("oldest-ready-open", "old-stream", "newest-stream"),
            trimmed.tasks.map(ReaderTranslationTask::id),
        )
    }

    private fun sampleTask(
        id: String,
        status: ReaderTranslationTaskStatus,
    ) = ReaderTranslationTask(
        id = id,
        targetKey = "key:$id",
        label = "Page 1",
        request = ReaderTranslationRequest(selectedText = "Hello"),
        status = status,
    )
}
