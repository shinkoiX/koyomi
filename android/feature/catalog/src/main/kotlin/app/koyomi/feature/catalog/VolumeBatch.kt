package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.volumeText

internal data class VolumeBatch(
    val count: Int,
    val range: String?,
    val canMark: Boolean,
    val canClear: Boolean,
)

internal fun volumeBatch(volumes: List<CatalogChapter>, volumeId: String): VolumeBatch? {
    val end = volumes.indexOfFirst { it.id == volumeId }
    if (end < 1) return null
    val through = volumes.take(end + 1)
    val numbers = through.mapNotNull { it.volume?.number }
    val sequential = numbers.size == through.size && numbers.zipWithNext().all { (prev, next) ->
        next == prev + 0.5 || (prev % 1.0 == 0.0 && next == prev + 1)
    }
    return VolumeBatch(
        count = through.size,
        range = if (sequential) numbers.first().volumeText() + "–" + numbers.last().volumeText() else null,
        canMark = through.any { !it.isCompleted },
        canClear = through.any { it.isCompleted },
    )
}
