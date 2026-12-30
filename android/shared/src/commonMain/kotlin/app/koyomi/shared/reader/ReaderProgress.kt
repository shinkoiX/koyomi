package app.koyomi.shared.reader

data class ReaderContentItem(
    val id: String,
    val title: String,
    val order: Int,
    val isCompleted: Boolean,
    val majorTitle: String?,
    val pageCount: Int?,
    val coverThumbnail: String?,
    val entries: List<ReaderEntry> = emptyList(),
    val volumeNumber: Double? = null,
    val volumeSubtitle: String? = null,
)

data class ReaderEntry(
    val chapterId: String,
    val title: String,
    val index: Int,
    val side: String? = null,
)

data class ReaderSeriesVolumeItem(
    val id: String,
    val title: String,
    val coverThumbnail: String? = null,
    val volumeNumber: Double? = null,
    val volumeSubtitle: String? = null,
    val pageCount: Int? = null,
    val isActive: Boolean = false,
)

data class ReaderPosition(
    val bookId: String,
    val contentId: String,
    val contentTitle: String,
    val contentRevision: String,
    val anchorIndex: Int,
    val anchorOffsetPx: Float,
    val contentProgress: Float,
    val bookProgress: Float,
    val updatedAt: String? = null,
)
