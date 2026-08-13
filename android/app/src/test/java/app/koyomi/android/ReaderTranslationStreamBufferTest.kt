package app.koyomi.android

import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.ExperimentalCoroutinesApi
import org.junit.Assert.assertEquals
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ReaderTranslationStreamBufferTest {
    @Test
    fun batchesRapidDeltasAndFlushesTheRemainderImmediately() = runTest {
        val updates = mutableListOf<String>()
        val buffer = ReaderTranslationStreamBuffer(this, updates::add)

        repeat(100) { buffer.append("x") }
        runCurrent()
        assertEquals(emptyList<String>(), updates)

        advanceTimeBy(ReaderTranslationFlushIntervalMs - 1)
        runCurrent()
        assertEquals(emptyList<String>(), updates)

        advanceTimeBy(1)
        runCurrent()
        assertEquals(listOf("x".repeat(100)), updates)

        buffer.append("done")
        buffer.flush()
        assertEquals(listOf("x".repeat(100), "done"), updates)
    }

    @Test
    fun clearDropsBufferedTextAndCancelsItsScheduledUpdate() = runTest {
        val updates = mutableListOf<String>()
        val buffer = ReaderTranslationStreamBuffer(this, updates::add)

        buffer.append("stale")
        buffer.clear()
        advanceTimeBy(ReaderTranslationFlushIntervalMs)
        runCurrent()

        assertEquals(emptyList<String>(), updates)
    }
}
