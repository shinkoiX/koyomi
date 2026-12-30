package app.koyomi.android

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.network.NextSeriesBookDto
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

internal enum class ReaderSeriesDirection {
    Next,
    Previous,
}

internal sealed interface PreparedBook {
    val revision: String
    val id: String
    data class Epub(val reader: EpubReaderDto) : PreparedBook {
        override val revision get() = reader.contentRevision
        override val id get() = reader.bookId
    }
    data class Manga(val reader: MangaReaderDto, val options: MangaReaderRequestOptions) : PreparedBook {
        override val revision get() = reader.contentRevision
        override val id get() = reader.bookId
    }
}

internal val NextSeriesBookDto.bookProgressPercent: Int?
    get() = progress?.let { (it.bookProgress * 100).roundToInt() }

internal val NextSeriesBookDto.resumePosition: ReaderPosition?
    get() = progress?.toReaderPosition()

internal class ReaderSeriesController(
    private val scope: CoroutineScope,
    private val revision: String,
    private val allowPreload: Boolean,
    private val lookup: suspend () -> NextSeriesBookDto?,
    private val prepare: suspend (NextSeriesBookDto) -> PreparedBook,
    private val finishBook: suspend (ReaderPosition) -> Boolean,
    private val open: (NextSeriesBookDto, PreparedBook, ReaderPosition) -> Unit,
    val direction: ReaderSeriesDirection = ReaderSeriesDirection.Next,
) {
    private var next by mutableStateOf<NextSeriesBookDto?>(null)
    private var position: ReaderPosition? = null
    private var request: Deferred<Result<PreparedBook>>? = null

    var prompt by mutableStateOf<NextSeriesBookDto?>(null)
        private set
    var pending by mutableStateOf(false)
        private set
    var error by mutableStateOf<Int?>(null)
        private set
    val available get() = next != null

    suspend fun discover() {
        next = runCatching { lookup() }.getOrNull()?.takeIf { it.sourceRevision == revision }
    }

    fun ask(end: ReaderPosition) {
        val candidate = next ?: return
        if (prompt != null || end.contentRevision != revision) return
        position = end
        prompt = candidate
        if (allowPreload) request = load(candidate)
    }

    fun dismiss() {
        if (pending) return
        request?.cancel()
        request = null
        prompt = null
        position = null
        error = null
    }

    private fun load(target: NextSeriesBookDto) = scope.async { runCatching { prepare(target) } }

    fun confirm() {
        val candidate = prompt ?: return
        val end = position ?: return
        if (pending || candidate != next) return
        pending = true
        error = null
        scope.launch {
            try {
                val content = request ?: load(candidate).also { request = it }
                val latest = lookup()
                ensureActive()
                if (latest != candidate) {
                    content.cancel()
                    next = latest?.takeIf { it.sourceRevision == revision }
                    error = if (direction == ReaderSeriesDirection.Previous) {
                        R.string.koyomi_previous_changed
                    } else {
                        R.string.koyomi_next_changed
                    }
                    return@launch
                }
                val payload = content.await().getOrThrow()
                if (payload.id != candidate.id || payload.revision != candidate.contentRevision) {
                    next = null
                    error = if (direction == ReaderSeriesDirection.Previous) {
                        R.string.koyomi_previous_changed
                    } else {
                        R.string.koyomi_next_changed
                    }
                    return@launch
                }
                if (!finishBook(end)) {
                    error = R.string.koyomi_next_save_failed
                    return@launch
                }
                ensureActive()
                open(candidate, payload, end)
                prompt = null
                request = null
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                error = if (direction == ReaderSeriesDirection.Previous) {
                    R.string.koyomi_previous_open_failed
                } else {
                    R.string.koyomi_next_open_failed
                }
            } finally {
                if (error != null) {
                    request?.cancel()
                    request = null
                }
                pending = false
            }
        }
    }
}
