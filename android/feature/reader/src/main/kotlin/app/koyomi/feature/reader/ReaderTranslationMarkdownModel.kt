package app.koyomi.feature.reader

internal data class ReaderTranslationMarkdownChunk(
    val startOffset: Int,
    val text: String,
    val isComplete: Boolean,
)

internal fun splitReaderTranslationMarkdownChunks(text: String): List<ReaderTranslationMarkdownChunk> {
    val normalizedText = text.replace("\r\n", "\n")
    if (normalizedText.isBlank()) return emptyList()

    val chunks = mutableListOf<ReaderTranslationMarkdownChunk>()
    var chunkStart = 0
    var lineStart = 0
    var isInsideCodeFence = false

    normalizedText.forEachIndexed { index, character ->
        if (character != '\n') return@forEachIndexed
        val line = normalizedText.substring(lineStart, index)
        if (line.trim().startsWith("```")) isInsideCodeFence = !isInsideCodeFence
        if (!isInsideCodeFence && line.isBlank()) {
            addReaderTranslationMarkdownChunk(
                chunks = chunks,
                source = normalizedText,
                start = chunkStart,
                end = lineStart,
                isComplete = true,
            )
            chunkStart = index + 1
        }
        lineStart = index + 1
    }

    addReaderTranslationMarkdownChunk(
        chunks = chunks,
        source = normalizedText,
        start = chunkStart,
        end = normalizedText.length,
        isComplete = false,
    )
    return chunks
}

private fun addReaderTranslationMarkdownChunk(
    chunks: MutableList<ReaderTranslationMarkdownChunk>,
    source: String,
    start: Int,
    end: Int,
    isComplete: Boolean,
) {
    val contentStart = source.indexOfFirstNonNewline(start, end)
    val contentEnd = source.indexAfterLastNonNewline(contentStart, end)
    if (contentStart >= contentEnd) return
    chunks += ReaderTranslationMarkdownChunk(
        startOffset = contentStart,
        text = source.substring(contentStart, contentEnd),
        isComplete = isComplete,
    )
}

private fun String.indexOfFirstNonNewline(start: Int, end: Int): Int {
    var index = start
    while (index < end && this[index] == '\n') index += 1
    return index
}

private fun String.indexAfterLastNonNewline(start: Int, end: Int): Int {
    var index = end
    while (index > start && this[index - 1] == '\n') index -= 1
    return index
}
