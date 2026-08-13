package app.koyomi.feature.reader.epub

import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition

data class EpubPublication(
    val bookId: String,
    val title: String,
    val author: String,
    val chapters: List<ReaderContentItem>,
    val selectedChapterId: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphs: List<String>,
    val restoredPosition: ReaderPosition?,
    val navigationTarget: EpubNavigationTarget?,
    val restoreToken: String? = null,
)

data class EpubPreloadedPublication(
    val bookId: String,
    val selectedChapterId: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphs: List<String>,
)
