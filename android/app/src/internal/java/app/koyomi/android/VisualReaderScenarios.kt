package app.koyomi.android

import android.content.Context
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import app.koyomi.feature.reader.epub.EpubPublication
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.epub.EpubReaderViewModel
import app.koyomi.feature.reader.manga.MangaPublication
import app.koyomi.feature.reader.manga.MangaReaderRoute
import app.koyomi.feature.reader.manga.MangaReaderViewModel
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults

@Composable
internal fun VisualEpubReaderScenario(
    fixture: VisualEpubFixture,
    context: Context,
) {
    val appearance = remember(fixture.appearance) {
        epubReaderAppearanceDefaults.copy(
            readingDirection = fixture.appearance.readingDirection,
            readingMode = fixture.appearance.readingMode,
            backgroundColor = fixture.appearance.backgroundColor,
        )
    }
    val publication = remember(fixture) {
        EpubPublication(
            bookId = fixture.bookId,
            title = fixture.title,
            author = fixture.author,
            chapters = fixture.chapters.map(VisualReaderContentFixture::toReaderContentItem),
            selectedChapterId = fixture.selectedChapterId,
            chapterTitle = fixture.selectedChapterTitle,
            contentRevision = fixture.contentRevision,
            paragraphs = fixture.paragraphs,
            restoredPosition = null,
            navigationTarget = null,
        )
    }
    val viewModel = remember(publication, appearance) {
        EpubReaderViewModel().apply {
            setPublication(publication)
            setAppearance(appearance)
        }
    }
    EpubReaderRoute(
        onBack = {},
        publication = publication,
        appearance = appearance,
        editorAppearance = appearance,
        keepChromeVisible = true,
        loadResource = context::loadVisualReaderResource,
        modifier = Modifier.fillMaxSize(),
        viewModel = viewModel,
    )
}

@Composable
internal fun VisualMangaReaderScenario(
    fixture: VisualMangaFixture,
    context: Context,
) {
    val appearance = remember(fixture.appearance) {
        mangaReaderAppearanceDefaults.copy(
            readingMode = fixture.appearance.readingMode,
            pageLayoutMode = fixture.appearance.pageLayoutMode,
            pageTurnDirection = fixture.appearance.pageTurnDirection,
            backgroundColor = fixture.appearance.backgroundColor,
            pageScale = fixture.appearance.pageScale,
            doublePageIncludesCover = fixture.appearance.doublePageIncludesCover,
        )
    }
    val pageImages = remember(fixture.pages) {
        val imagesByAsset = fixture.pages
            .map(VisualMangaPageFixture::imageAsset)
            .distinct()
            .associateWith(context::loadVisualReaderResource)
        fixture.pages.associate { page ->
            page.index to checkNotNull(imagesByAsset[page.imageAsset])
        }
    }
    val publication = remember(fixture) {
        MangaPublication(
            bookId = fixture.bookId,
            title = fixture.title,
            author = fixture.author,
            contentRevision = fixture.contentRevision,
            pages = fixture.pages.map { page ->
                MangaPage(
                    index = page.index,
                    label = "${fixture.selectedVolumeTitle} · ${page.index + 1}",
                    aspectRatio = page.width.toFloat() / page.height,
                    sourcePageIndexes = page.sourcePageIndexes,
                    pixelWidth = page.width,
                    pixelHeight = page.height,
                )
            },
            volumes = fixture.volumes.map(VisualReaderContentFixture::toReaderContentItem),
            selectedVolumeId = fixture.selectedVolumeId,
            selectedVolumeTitle = fixture.selectedVolumeTitle,
            restoredPosition = null,
        )
    }
    val viewModel = remember(publication, appearance) {
        MangaReaderViewModel().apply {
            setPublication(publication)
            setAppearance(appearance)
        }
    }
    MangaReaderRoute(
        onBack = {},
        publication = publication,
        appearance = appearance,
        editorAppearance = appearance,
        keepChromeVisible = true,
        pageImages = pageImages,
        modifier = Modifier.fillMaxSize(),
        viewModel = viewModel,
    )
}

private fun VisualReaderContentFixture.toReaderContentItem() = ReaderContentItem(
    id = id,
    title = title,
    order = order,
    isCompleted = false,
    majorTitle = majorTitle,
    pageCount = pageCount,
    coverThumbnail = null,
)
