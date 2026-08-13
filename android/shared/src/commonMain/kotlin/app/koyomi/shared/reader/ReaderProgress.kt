package app.koyomi.shared.reader

data class ReaderContentItem(
    val id: String,
    val title: String,
    val order: Int,
    val isCompleted: Boolean,
    val majorTitle: String?,
    val pageCount: Int?,
    val coverThumbnail: String?,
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
