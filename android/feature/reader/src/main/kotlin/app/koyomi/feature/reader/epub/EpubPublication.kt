package app.koyomi.feature.reader.epub

import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSeriesVolumeItem

data class EpubPublication(
    val bookId: String,
    val title: String,
    val author: String,
    val chapters: List<ReaderContentItem>,
    val selectedChapterId: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphs: List<String>,
    /** The book's stylesheet scoped to the reader content; null from servers that predate it. */
    val bookStylesheet: String? = null,
    val restoredPosition: ReaderPosition?,
    val navigationTarget: EpubNavigationTarget?,
    val restoreToken: String? = null,
    val series: List<ReaderSeriesVolumeItem> = emptyList(),
    val hasImplicitChaptersOnly: Boolean = false,
)

data class EpubPreloadedPublication(
    val bookId: String,
    val selectedChapterId: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphs: List<String>,
    val bookStylesheet: String? = null,
)
