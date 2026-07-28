package app.koyomi.core.designsystem

import java.util.Locale
import kotlin.math.ceil
import kotlin.math.min

private const val titleHorizontalAreaRatio = 0.84f
private const val titleLineHeightRatio = 1.4f
private const val estimatedTitleAreaAspectRatio = 3.15f
private const val maxTitleCharacterAreaRatio = 0.38f
private const val unsignedIntMask = 0xffff_ffffL

internal data class DefaultBookCoverPresentation(
    val titleLines: List<String>,
    val estimatedLineCount: Int,
)

internal fun createDefaultBookCoverPresentation(title: String): DefaultBookCoverPresentation {
    val titleLines = splitDefaultCoverTitle(title)
    return DefaultBookCoverPresentation(
        titleLines = titleLines.map { it.uppercase(Locale.US) },
        estimatedLineCount = estimateTitleLineCount(titleLines),
    )
}

fun defaultBookCoverPalette(title: String): KoyomiCoverPalette {
    val hash = title.codePoints().toArray().fold(0L) { currentHash, codePoint ->
        (currentHash * 31L + codePoint) and unsignedIntMask
    }
    return KoyomiCoverPalette.entries[(hash % KoyomiCoverPalette.entries.size).toInt()]
}

internal fun defaultCoverTitleFontSize(
    areaWidth: Float,
    areaHeight: Float,
    estimatedLineCount: Int,
): Float = min(
    min(
        areaWidth * maxTitleCharacterAreaRatio,
        areaHeight * maxTitleCharacterAreaRatio,
    ),
    areaWidth * titleHorizontalAreaRatio /
        (estimatedLineCount.coerceAtLeast(1) * titleLineHeightRatio),
)

private fun splitDefaultCoverTitle(title: String): List<String> {
    val normalizedTitle = title.trim()
    if (normalizedTitle.isEmpty()) return listOf("")

    val titleLines = mutableListOf<String>()
    val currentLine = StringBuilder()
    val codePoints = normalizedTitle.codePoints().toArray()
    var index = 0

    while (index < codePoints.size) {
        val codePoint = codePoints[index]
        when {
            Character.isWhitespace(codePoint) -> {
                addTitleLine(titleLines, currentLine.toString())
                currentLine.clear()
            }
            codePoint.isTitleBreakSymbol() -> {
                val token = String(Character.toChars(codePoint))
                if (token in leftPairedTitleSymbols) {
                    currentLine.append(token)
                } else {
                    addTitleSymbolLine(titleLines, currentLine.append(token).toString())
                    currentLine.clear()
                }
            }
            else -> currentLine.appendCodePoint(codePoint)
        }
        index += 1
    }

    addTitleLine(titleLines, currentLine.toString())
    return titleLines.ifEmpty { listOf(normalizedTitle) }
}

private fun addTitleSymbolLine(titleLines: MutableList<String>, titleLine: String) {
    val normalizedLine = titleLine.trim()
    if (normalizedLine.codePoints().allMatch { it.isTitleBreakSymbol() } && titleLines.isNotEmpty()) {
        titleLines[titleLines.lastIndex] += normalizedLine
    } else if (normalizedLine.isNotEmpty()) {
        titleLines += normalizedLine
    }
}

private fun addTitleLine(titleLines: MutableList<String>, titleLine: String) {
    titleLine.trim().takeIf(String::isNotEmpty)?.let(titleLines::add)
}

private fun estimateTitleLineCount(titleLines: List<String>): Int {
    val characterCounts = titleLines.map { it.codePointCount(0, it.length) }
    val minimumColumnCount = characterCounts.size.coerceAtLeast(1)
    val maximumColumnCount = characterCounts.sum().coerceAtLeast(minimumColumnCount)

    return (minimumColumnCount..maximumColumnCount).first { availableColumnCount ->
        estimateRequiredTitleColumnCount(characterCounts, availableColumnCount) <= availableColumnCount
    }
}

private fun estimateRequiredTitleColumnCount(
    characterCounts: List<Int>,
    availableColumnCount: Int,
): Int {
    val fontSizeRatio = min(
        maxTitleCharacterAreaRatio,
        titleHorizontalAreaRatio / (availableColumnCount * titleLineHeightRatio),
    )
    val charactersPerColumn = estimatedTitleAreaAspectRatio / fontSizeRatio
    return characterCounts.sumOf { characterCount ->
        ceil(characterCount / charactersPerColumn).toInt().coerceAtLeast(1)
    }
}

private fun Int.isTitleBreakSymbol(): Boolean = when (Character.getType(this)) {
    Character.CONNECTOR_PUNCTUATION.toInt(),
    Character.DASH_PUNCTUATION.toInt(),
    Character.START_PUNCTUATION.toInt(),
    Character.END_PUNCTUATION.toInt(),
    Character.INITIAL_QUOTE_PUNCTUATION.toInt(),
    Character.FINAL_QUOTE_PUNCTUATION.toInt(),
    Character.OTHER_PUNCTUATION.toInt(),
    Character.MATH_SYMBOL.toInt(),
    Character.CURRENCY_SYMBOL.toInt(),
    Character.MODIFIER_SYMBOL.toInt(),
    Character.OTHER_SYMBOL.toInt(),
    -> true
    else -> false
}

private val leftPairedTitleSymbols = setOf(
    "\"",
    "'",
    "(",
    "[",
    "{",
    "<",
    "«",
    "‹",
    "‘",
    "“",
    "‚",
    "„",
    "（",
    "［",
    "｛",
    "｟",
    "〈",
    "《",
    "「",
    "『",
    "【",
    "〔",
    "〖",
    "〘",
    "〚",
    "〝",
    "﹁",
    "﹃",
)
