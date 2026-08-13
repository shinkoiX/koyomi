package app.koyomi.android

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

internal const val ReaderTranslationFlushIntervalMs = 100L

internal class ReaderTranslationStreamBuffer(
    private val scope: CoroutineScope,
    private val onFlush: (String) -> Unit,
) {
    private val pendingText = StringBuilder()
    private var flushJob: Job? = null

    fun append(text: String) {
        pendingText.append(text)
        if (flushJob?.isActive == true) return
        flushJob = scope.launch {
            delay(ReaderTranslationFlushIntervalMs)
            flushJob = null
            publishPendingText()
        }
    }

    fun flush() {
        flushJob?.cancel()
        flushJob = null
        publishPendingText()
    }

    fun clear() {
        flushJob?.cancel()
        flushJob = null
        pendingText.clear()
    }

    private fun publishPendingText() {
        if (pendingText.isEmpty()) return
        val text = pendingText.toString()
        pendingText.clear()
        onFlush(text)
    }
}
