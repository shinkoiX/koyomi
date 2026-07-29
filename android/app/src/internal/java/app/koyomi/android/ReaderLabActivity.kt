package app.koyomi.android

import android.os.Bundle
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.feature.reader.epub.EpubPublication
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.manga.MangaPublication
import app.koyomi.feature.reader.manga.MangaReaderRoute

class ReaderLabActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            KoyomiTheme {
                if (intent.getStringExtra(ReaderExtra) == MangaReader) {
                    MangaReaderRoute(
                        onBack = ::finish,
                        publication = MangaPublication(
                            title = "Manga reader stress publication",
                            contentRevision = "internal-manga-reader-lab",
                            pageCount = MangaPageCount,
                        ),
                        pageImages = mangaPageImages,
                    )
                } else {
                    EpubReaderRoute(
                        onBack = ::finish,
                        publication = EpubPublication(
                            title = "EPUB reader stress publication",
                            author = "Koyomi internal validation",
                            chapterTitle = "Layout and selection validation",
                            contentRevision = "internal-epub-reader-lab",
                            paragraphs = epubParagraphs,
                        ),
                    )
                }
            }
        }
    }
}

private const val ReaderExtra = "reader"
private const val MangaReader = "manga"
private const val MangaPageCount = 500

private val epubParagraphs = List(2_000) { index ->
    val marker = when (index) {
        0 -> """<span class="reader-lab-selection-start">Selection start.</span>"""
        1_999 -> """<span class="reader-lab-selection-end">Selection end.</span>"""
        else -> ""
    }
    "$marker Paragraph ${index + 1}. The internal reader lab verifies long-layout stability, " +
        "page navigation, writing direction, and native text selection."
} + """<a href="https://example.invalid/reader-lab">Blocked external navigation fixture</a>"""

private val mangaPageImage = Base64.decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    Base64.DEFAULT,
)

private val mangaPageImages = (0 until MangaPageCount).associateWith { mangaPageImage }
