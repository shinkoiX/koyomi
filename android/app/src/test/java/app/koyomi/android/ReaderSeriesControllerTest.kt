package app.koyomi.android

import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.NextSeriesBookDto
import app.koyomi.shared.network.ReadingProgressDto
import app.koyomi.shared.network.VolumeInfoDto
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ReaderSeriesControllerTest {
    private val end = ReaderPosition("A", "last", "End", "a1", 10, 0f, 1f, 1f)
    private val candidate = NextSeriesBookDto("B", "Book", VolumeInfoDto(0.5), "b1", "a1", false)
    private val payload = PreparedBook.Epub(
        EpubReaderDto("B", "b1", "Book", "", emptyList(), "one", "Start", listOf("Hello"), ""),
    )

    @Test
    fun preloadsOnceAndWaitsForSuccessfulSaveBeforeOpening() = runTest {
        val gate = CompletableDeferred<Unit>()
        var loads = 0
        var opens = 0
        var saves = 0
        val controller = ReaderSeriesController(
            this, "a1", true, { candidate }, { loads++; payload },
            { saves++; gate.await(); true }, { _, _, _ -> opens++ },
        )
        controller.discover()
        assertEquals(0, loads)
        controller.ask(end)
        controller.ask(end)
        runCurrent()
        assertEquals(1, loads)
        controller.confirm()
        controller.confirm()
        runCurrent()
        assertEquals(0, opens)
        gate.complete(Unit)
        runCurrent()
        assertEquals(1, saves)
        assertEquals(1, opens)
        assertEquals(1, loads)
    }

    @Test
    fun disabledPreloadingAndCancellationLeaveProgressUntouched() = runTest {
        var next: NextSeriesBookDto? = candidate
        var loads = 0
        var saves = 0
        val controller = ReaderSeriesController(
            this, "a1", false, { next }, { loads++; payload },
            { saves++; false }, { _, _, _ -> error("Must not switch") },
        )
        controller.discover()
        controller.ask(end)
        controller.dismiss()
        runCurrent()
        assertEquals(0, loads)
        assertEquals(0, saves)
        assertNull(controller.prompt)
        controller.ask(end)
        controller.confirm()
        runCurrent()
        assertEquals(R.string.koyomi_next_save_failed, controller.error)
        next = null
        controller.confirm()
        runCurrent()
        assertEquals(R.string.koyomi_next_changed, controller.error)
        assertEquals(1, saves)
        controller.dismiss()
        controller.ask(end)
        assertNull(controller.prompt)
    }

    @Test
    fun cancellingAnInflightLoadNeverSavesOrNavigates() = runTest {
        val gate = CompletableDeferred<Unit>()
        var cancelled = false
        val controller = ReaderSeriesController(
            this, "a1", true, { candidate },
            {
                try { gate.await() } finally { cancelled = true }
                payload
            },
            { error("No save on dismissal") }, { _, _, _ -> error("No navigation on dismissal") },
        )
        controller.discover()
        controller.ask(end)
        runCurrent()
        controller.dismiss()
        runCurrent()
        assertEquals(true, cancelled)
        assertNull(controller.prompt)
    }

    @Test
    fun rejectsStaleSourceAndTargetRevisions() = runTest {
        var next = candidate.copy(sourceRevision = "different")
        val controller = ReaderSeriesController(
            this, "a1", true, { next }, { payload },
            { error("A stale book must not be finished") }, { _, _, _ -> error("Must not switch") },
        )
        controller.discover()
        controller.ask(end)
        assertNull(controller.prompt)
        next = candidate.copy(contentRevision = "replaced")
        controller.discover()
        controller.ask(end)
        controller.confirm()
        runCurrent()
        assertEquals(R.string.koyomi_next_changed, controller.error)
    }

    @Test
    fun displaysTheWholeBookPercentageAndOmitsItWithoutProgress() {
        val position = ReadingProgressDto("B", "two", "Two", "b1", 8, 2f, 0.4f, 0.667f, "t")
        assertNull(candidate.bookProgressPercent)
        assertEquals(67, candidate.copy(progress = position).bookProgressPercent)
        assertEquals(0, candidate.copy(progress = position.copy(bookProgress = 0f)).bookProgressPercent)
        assertEquals(100, candidate.copy(progress = position.copy(bookProgress = 1f)).bookProgressPercent)
    }

    @Test
    fun resumesSavedPositionEvenWhenCompleted() {
        val book = candidate.copy(progress = ReadingProgressDto("B", "two", "Two", "b1", 8, 2f, 0.4f, 0.6f, "t"))
        assertEquals(8, book.resumePosition?.anchorIndex)
        assertEquals(8, book.copy(isCompleted = true).resumePosition?.anchorIndex)
        assertNull(candidate.resumePosition)
    }

    @Test
    fun previousDirectionReportsPreviousErrorsAndOpensPreviousBook() = runTest {
        var previous: NextSeriesBookDto? = candidate
        var opens = 0
        val controller = ReaderSeriesController(
            scope = this,
            revision = "a1",
            allowPreload = false,
            lookup = { previous },
            prepare = { payload },
            finishBook = { true },
            open = { _, _, _ -> opens++ },
            direction = ReaderSeriesDirection.Previous,
        )
        controller.discover()
        controller.ask(end)
        previous = null
        controller.confirm()
        runCurrent()
        assertEquals(R.string.koyomi_previous_changed, controller.error)
        assertEquals(0, opens)

        previous = candidate
        controller.dismiss()
        controller.discover()
        controller.ask(end)
        controller.confirm()
        runCurrent()
        assertEquals(1, opens)
        assertNull(controller.prompt)
    }
}
