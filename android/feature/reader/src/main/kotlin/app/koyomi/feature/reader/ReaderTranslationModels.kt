package app.koyomi.feature.reader

import app.koyomi.shared.reader.ReaderTranslationRequest
import java.util.Locale
import kotlin.math.roundToInt

const val MaxReaderTranslationTasks = 8
private const val MaxTextSnippetCodePoints = 22

enum class ReaderTranslationTaskStatus {
    Streaming,
    Ready,
    Error,
}

data class ReaderTranslationOriginPoint(
    val xPx: Float,
    val yPx: Float,
)

data class ReaderTranslationFlight(
    val id: String,
    val taskId: String,
    val origin: ReaderTranslationOriginPoint? = null,
)

data class ReaderTranslationTask(
    val id: String,
    val targetKey: String,
    val label: String,
    val request: ReaderTranslationRequest,
    val status: ReaderTranslationTaskStatus,
    val selectedModel: String = "",
    val text: String = "",
    val thinkingText: String = "",
    val error: String? = null,
    val createdAtMillis: Long = 0L,
    val startedAtMillis: Long? = null,
    val elapsedMillis: Long? = null,
)

data class ReaderTranslationUiState(
    val tasks: List<ReaderTranslationTask> = emptyList(),
    val activeTaskId: String? = null,
    val flights: List<ReaderTranslationFlight> = emptyList(),
) {
    val activeTask: ReaderTranslationTask?
        get() = activeTaskId?.let { id -> tasks.firstOrNull { it.id == id } }

    val isDialogOpen: Boolean
        get() = activeTask != null
}

data class TrimmedTranslationTasks(
    val tasks: List<ReaderTranslationTask>,
    val evictedIds: List<String>,
)

fun buildReaderTranslationTargetKey(request: ReaderTranslationRequest): String {
    val manga = request.mangaImage
    if (manga != null) {
        return listOf(
            "manga",
            request.bookId.orEmpty(),
            manga.volumeId,
            manga.pageIndex.toString(),
            manga.pageLayout.name,
            manga.pageTurnDirection.name,
            if (manga.doublePageIncludesCover) "cover" else "nocover",
        ).joinToString(":")
    }
    return "text:${request.bookId.orEmpty()}:${normalizeWhitespace(request.selectedText)}"
}

fun formatReaderTranslationTaskLabel(
    request: ReaderTranslationRequest,
    pageLabel: (Int) -> String = { "Page $it" },
    fallbackTitle: String = "Translation",
): String {
    val manga = request.mangaImage
    if (manga != null) {
        return pageLabel(manga.pageIndex + 1)
    }
    val normalized = normalizeWhitespace(request.selectedText)
    if (normalized.isEmpty()) return fallbackTitle
    return truncateCodePoints(normalized, MaxTextSnippetCodePoints)
}

fun formatReaderTranslationElapsed(elapsedMillis: Long): String =
    String.format(Locale.US, "%.1fs", elapsedMillis.coerceAtLeast(0L) / 1000.0)

fun getReaderTranslationLiveElapsedMillis(
    task: ReaderTranslationTask,
    nowMillis: Long,
): Long? = if (task.status == ReaderTranslationTaskStatus.Streaming && task.startedAtMillis != null) {
    (nowMillis - task.startedAtMillis).coerceAtLeast(0L)
} else {
    task.elapsedMillis
}

fun shouldRemoveTranslationTaskOnDialogClose(
    status: ReaderTranslationTaskStatus,
): Boolean = status != ReaderTranslationTaskStatus.Streaming

fun clampReaderTranslationRailTopPx(
    desiredTopPx: Float,
    railHeightPx: Float,
    containerHeightPx: Float,
    minTopPx: Float,
    bottomMarginPx: Float,
): Float {
    val safeMinTop = minTopPx.coerceAtLeast(0f)
    val maxTop = (containerHeightPx - railHeightPx.coerceAtLeast(0f) - bottomMarginPx.coerceAtLeast(0f))
        .coerceAtLeast(safeMinTop)
    if (!desiredTopPx.isFinite()) return safeMinTop
    return desiredTopPx.roundToInt().toFloat().coerceIn(safeMinTop, maxTop)
}

fun trimReaderTranslationTasks(
    tasks: List<ReaderTranslationTask>,
    maxTasks: Int = MaxReaderTranslationTasks,
    protectedTaskId: String? = null,
): TrimmedTranslationTasks {
    if (tasks.size <= maxTasks) {
        return TrimmedTranslationTasks(tasks = tasks, evictedIds = emptyList())
    }
    val kept = tasks.toMutableList()
    val evicted = mutableListOf<String>()
    while (kept.size > maxTasks) {
        val index = kept.indexOfFirst { task ->
            task.id != protectedTaskId && task.status != ReaderTranslationTaskStatus.Streaming
        }
        if (index < 0) break
        evicted += kept.removeAt(index).id
    }
    return TrimmedTranslationTasks(tasks = kept, evictedIds = evicted)
}

private fun normalizeWhitespace(value: String): String =
    value.trim().replace(Regex("\\s+"), " ")

private fun truncateCodePoints(value: String, maxCodePoints: Int): String {
    val count = value.codePointCount(0, value.length)
    if (count <= maxCodePoints) return value
    val endOffset = value.offsetByCodePoints(0, maxCodePoints)
    return "${value.substring(0, endOffset)}…"
}
