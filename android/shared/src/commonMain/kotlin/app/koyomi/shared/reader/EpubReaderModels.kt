package app.koyomi.shared.reader

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class EpubReadingDirection {
    @SerialName("horizontal")
    Horizontal,

    @SerialName("vertical")
    Vertical,
}

@Serializable
enum class EpubReadingMode {
    @SerialName("scroll")
    Scroll,

    @SerialName("pageTurn")
    PageTurn,
}

data class EpubLayoutMode(
    val direction: EpubReadingDirection,
    val mode: EpubReadingMode,
) {
    val label: String
        get() = "${direction.name} ${mode.name}"
}

val epubLayoutModes = EpubReadingDirection.entries.flatMap { direction ->
    EpubReadingMode.entries.map { mode ->
        EpubLayoutMode(direction, mode)
    }
}

data class EpubSelection(
    val text: String,
    val startPage: Int,
    val endPage: Int,
) {
    val spansPages: Boolean
        get() = startPage != endPage
}
