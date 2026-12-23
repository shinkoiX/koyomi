package app.koyomi.feature.reader.manga

import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition

data class MangaPublication(
    val bookId: String,
    val title: String,
    val author: String,
    val contentRevision: String,
    val pages: List<MangaPage>,
    val volumes: List<ReaderContentItem>,
    val selectedVolumeId: String,
    val selectedVolumeTitle: String,
    val restoredPosition: ReaderPosition?,
    val restoreToken: String? = null,
    val isEntryJump: Boolean = false,
)
