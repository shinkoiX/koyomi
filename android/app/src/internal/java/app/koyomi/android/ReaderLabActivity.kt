package app.koyomi.android

import android.os.Bundle
import android.util.Base64
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.feature.reader.epub.EpubPublication
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.manga.MangaPublication
import app.koyomi.feature.reader.manga.MangaReaderRoute
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import kotlinx.coroutines.delay

class ReaderLabActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            KoyomiTheme {
                if (intent.getStringExtra(ReaderExtra) == MangaReader) {
                    MangaReaderRoute(
                        onBack = ::finish,
                        appearance = mangaReaderAppearanceDefaults,
                        publication = MangaPublication(
                            bookId = "internal-manga-reader-lab",
                            title = "Manga reader stress publication",
                            author = "Koyomi internal validation",
                            contentRevision = "internal-manga-reader-lab",
                            pages = List(MangaPageCount) { index ->
                                MangaPage(index, "Page ${index + 1}", 0.69f)
                            },
                            volumes = listOf(mangaVolume),
                            selectedVolumeId = mangaVolume.id,
                            selectedVolumeTitle = mangaVolume.title,
                            restoredPosition = null,
                        ),
                        pageImages = mangaPageImages,
                    )
                } else {
                    var readerMounted by remember { mutableStateOf(true) }
                    val repeatMounts = intent.getIntExtra(RepeatMountsExtra, 0)
                    LaunchedEffect(repeatMounts) {
                        repeat(repeatMounts) {
                            delay(1_000)
                            readerMounted = false
                            delay(100)
                            readerMounted = true
                        }
                    }
                    if (readerMounted) {
                        EpubReaderRoute(
                            onBack = ::finish,
                            appearance = epubReaderAppearanceDefaults,
                            publication = epubPublication,
                        )
                    }
                }
            }
        }
    }
}

private const val ReaderExtra = "reader"
private const val RepeatMountsExtra = "repeatMounts"
private const val MangaReader = "manga"
private const val MangaPageCount = 500

private val epubChapter = ReaderContentItem(
    id = "chapter-1",
    title = "Layout and selection validation",
    order = 0,
    isCompleted = false,
    majorTitle = null,
    pageCount = null,
    coverThumbnail = null,
)

private val mangaVolume = ReaderContentItem(
    id = "volume-1",
    title = "Volume 1",
    order = 0,
    isCompleted = false,
    majorTitle = null,
    pageCount = MangaPageCount,
    coverThumbnail = null,
)

private val epubParagraphs = List(2_000) { index ->
    val marker = when (index) {
        0 -> """<span class="reader-lab-selection-start">Selection start.</span>"""
        1_999 -> """<span class="reader-lab-selection-end">Selection end.</span>"""
        else -> ""
    }
    "$marker Paragraph ${index + 1}. The internal reader lab verifies long-layout stability, " +
        "page navigation, writing direction, and native text selection."
} + """<a href="https://example.invalid/reader-lab">Blocked external navigation fixture</a>"""

private val epubPublication = EpubPublication(
    bookId = "internal-epub-reader-lab",
    title = "EPUB reader stress publication",
    author = "Koyomi internal validation",
    chapters = listOf(epubChapter),
    selectedChapterId = epubChapter.id,
    chapterTitle = "Layout and selection validation",
    contentRevision = "internal-epub-reader-lab",
    paragraphs = epubParagraphs,
    restoredPosition = null,
    navigationTarget = null,
)

private val mangaPageImage = Base64.decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    Base64.DEFAULT,
)

private val mangaPageImages = (0 until MangaPageCount).associateWith { mangaPageImage }
