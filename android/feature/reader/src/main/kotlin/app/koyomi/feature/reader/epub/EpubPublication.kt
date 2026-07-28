package app.koyomi.feature.reader.epub

data class EpubPublication(
    val title: String,
    val author: String,
    val chapterTitle: String,
    val contentRevision: String,
    val paragraphs: List<String>,
)
