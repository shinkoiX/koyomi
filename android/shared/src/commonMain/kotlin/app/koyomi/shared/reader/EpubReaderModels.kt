package app.koyomi.shared.reader

enum class EpubReadingDirection {
    Horizontal,
    Vertical,
}

enum class EpubReadingMode {
    Scroll,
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
