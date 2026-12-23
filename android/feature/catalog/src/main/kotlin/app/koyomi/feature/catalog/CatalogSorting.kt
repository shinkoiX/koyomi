package app.koyomi.feature.catalog

internal fun List<CatalogBook>.sortedByCatalogTitle(): List<CatalogBook> =
    sortedWith { left, right ->
        compareCatalogLabels(left.volume?.title ?: left.title, right.volume?.title ?: right.title)
            .takeUnless { it == 0 }
            ?: (left.volume?.number ?: Double.POSITIVE_INFINITY)
                .compareTo(right.volume?.number ?: Double.POSITIVE_INFINITY)
                .takeUnless { it == 0 }
            ?: compareCatalogLabels(left.title, right.title)
    }

internal fun List<CatalogCollection>.sortedByCatalogIdentity(): List<CatalogCollection> =
    sortedWith { left, right ->
        compareCatalogLabels(left.sourceType, right.sourceType)
            .takeUnless { it == 0 }
            ?: compareCatalogLabels(left.title, right.title)
    }

internal fun compareCatalogLabels(left: String, right: String): Int {
    var leftIndex = 0
    var rightIndex = 0

    while (leftIndex < left.length && rightIndex < right.length) {
        val leftCharacter = left[leftIndex]
        val rightCharacter = right[rightIndex]

        if (leftCharacter.isDigit() && rightCharacter.isDigit()) {
            val leftEnd = left.indexAfterDigits(leftIndex)
            val rightEnd = right.indexAfterDigits(rightIndex)
            val numberComparison = compareNumericSegments(
                left.substring(leftIndex, leftEnd),
                right.substring(rightIndex, rightEnd),
            )
            if (numberComparison != 0) {
                return numberComparison
            }
            leftIndex = leftEnd
            rightIndex = rightEnd
            continue
        }

        val characterComparison = leftCharacter.lowercaseChar().compareTo(rightCharacter.lowercaseChar())
        if (characterComparison != 0) {
            return characterComparison
        }
        leftIndex += 1
        rightIndex += 1
    }

    return (left.length - leftIndex).compareTo(right.length - rightIndex)
}

private fun String.indexAfterDigits(startIndex: Int): Int {
    var index = startIndex
    while (index < length && this[index].isDigit()) {
        index += 1
    }
    return index
}

private fun compareNumericSegments(left: String, right: String): Int {
    val normalizedLeft = left.trimStart('0').ifEmpty { "0" }
    val normalizedRight = right.trimStart('0').ifEmpty { "0" }
    return normalizedLeft.length.compareTo(normalizedRight.length)
        .takeUnless { it == 0 }
        ?: normalizedLeft.compareTo(normalizedRight)
            .takeUnless { it == 0 }
        ?: left.length.compareTo(right.length)
}
