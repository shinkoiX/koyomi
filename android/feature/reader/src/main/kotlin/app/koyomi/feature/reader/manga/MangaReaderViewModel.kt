package app.koyomi.feature.reader.manga

import androidx.lifecycle.ViewModel
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.MangaSpread
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.nextMangaSpreadIndex
import app.koyomi.shared.reader.resolveMangaSpreads
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class MangaReaderUiState(
    val bookId: String = "",
    val title: String = "",
    val author: String = "",
    val contentRevision: String = "",
    val volumes: List<ReaderContentItem> = emptyList(),
    val selectedVolumeId: String = "",
    val selectedVolumeTitle: String = "",
    val previousVolumeId: String? = null,
    val nextVolumeId: String? = null,
    val pages: List<MangaPage> = emptyList(),
    val pageCount: Int = 0,
    val readingMode: MangaReadingMode = MangaReadingMode.PageTurn,
    val pageLayout: MangaPageLayout = MangaPageLayout.Adaptive,
    val readingDirection: MangaReadingDirection = MangaReadingDirection.RightToLeft,
    val includeCoverInDoublePage: Boolean = false,
    val isLandscape: Boolean = false,
    val spreads: List<MangaSpread> = emptyList(),
    val spreadIndex: Int = 0,
    val position: ReaderPosition? = null,
    val isSettingsOpen: Boolean = false,
)

class MangaReaderViewModel : ViewModel() {
    private val mutableState = MutableStateFlow(MangaReaderUiState())
    val state = mutableState.asStateFlow()

    fun setPublication(publication: MangaPublication?) {
        if (publication == null) return
        mutableState.update { current ->
            val volumeIndex = publication.volumes
                .indexOfFirst { it.id == publication.selectedVolumeId }
            val isSameContent = current.bookId == publication.bookId &&
                current.contentRevision == publication.contentRevision &&
                current.selectedVolumeId == publication.selectedVolumeId
            val restorePosition = if (isSameContent) {
                current.currentPositionAnchor()
            } else {
                publication.restoredPosition
                    ?.takeIf {
                        it.bookId == publication.bookId &&
                            it.contentRevision == publication.contentRevision &&
                            it.contentId == publication.selectedVolumeId
                    }
                    ?.let { MangaPositionAnchor(it.anchorIndex, it.anchorOffsetPx.toInt()) }
            }
            val spreads = buildMangaSpreads(
                pages = publication.pages,
                pageLayout = current.pageLayout,
                readingDirection = current.readingDirection,
                includeCoverInDoublePage = current.includeCoverInDoublePage,
                isLandscape = current.isLandscape,
            )
            current.copy(
                bookId = publication.bookId,
                title = publication.title,
                author = publication.author,
                contentRevision = publication.contentRevision,
                volumes = publication.volumes,
                selectedVolumeId = publication.selectedVolumeId,
                selectedVolumeTitle = publication.selectedVolumeTitle,
                previousVolumeId = publication.volumes.getOrNull(volumeIndex - 1)?.id,
                nextVolumeId = publication.volumes.getOrNull(volumeIndex + 1)?.id,
                pages = publication.pages,
                pageCount = publication.pages.size,
                spreads = spreads,
                spreadIndex = spreads.findSpreadIndex(publication.pages, restorePosition),
                position = if (isSameContent) current.position else publication.restoredPosition,
            )
        }
    }

    fun setReadingMode(readingMode: MangaReadingMode) {
        mutableState.update { current -> current.copy(readingMode = readingMode) }
    }

    fun setPageLayout(pageLayout: MangaPageLayout) {
        updateLayout { current -> current.copy(pageLayout = pageLayout) }
    }

    fun setReadingDirection(readingDirection: MangaReadingDirection) {
        updateLayout { current -> current.copy(readingDirection = readingDirection) }
    }

    fun setIncludeCoverInDoublePage(include: Boolean) {
        updateLayout { current -> current.copy(includeCoverInDoublePage = include) }
    }

    fun setLandscape(isLandscape: Boolean) {
        if (mutableState.value.isLandscape == isLandscape) return
        updateLayout { current -> current.copy(isLandscape = isLandscape) }
    }

    fun showSettings(show: Boolean) {
        mutableState.update { current -> current.copy(isSettingsOpen = show) }
    }

    fun previousSpread(): ReaderPosition? = moveBy(-1)

    fun nextSpread(): ReaderPosition? = moveBy(1)

    fun goToSpread(index: Int): ReaderPosition? {
        var position: ReaderPosition? = null
        mutableState.update { current ->
            val updated = current.copy(
                spreadIndex = nextMangaSpreadIndex(
                    current = index,
                    spreadCount = current.spreads.size,
                    delta = 0,
                ),
            )
            position = updated.toReaderPosition()
            updated.copy(position = position)
        }
        return position
    }

    private fun moveBy(delta: Int): ReaderPosition? {
        var position: ReaderPosition? = null
        mutableState.update { current ->
            val updated = current.copy(
                spreadIndex = nextMangaSpreadIndex(
                    current = current.spreadIndex,
                    spreadCount = current.spreads.size,
                    delta = delta,
                ),
            )
            position = updated.toReaderPosition()
            updated.copy(position = position)
        }
        return position
    }

    private fun updateLayout(transform: (MangaReaderUiState) -> MangaReaderUiState) {
        mutableState.update { current ->
            val positionAnchor = current.currentPositionAnchor()
            val updated = transform(current)
            val spreads = buildMangaSpreads(
                    pages = updated.pages,
                    pageLayout = updated.pageLayout,
                    readingDirection = updated.readingDirection,
                    includeCoverInDoublePage = updated.includeCoverInDoublePage,
                    isLandscape = updated.isLandscape,
                )
            updated.copy(
                spreads = spreads,
                spreadIndex = spreads.findSpreadIndex(updated.pages, positionAnchor),
            )
        }
    }
}

private fun buildMangaSpreads(
    pages: List<MangaPage>,
    pageLayout: MangaPageLayout,
    readingDirection: MangaReadingDirection,
    includeCoverInDoublePage: Boolean,
    isLandscape: Boolean,
): List<MangaSpread> = resolveMangaSpreads(
    pages = pages,
    layout = pageLayout,
    direction = readingDirection,
    includeCoverInDoublePage = includeCoverInDoublePage,
    isLandscape = isLandscape,
)

private data class MangaPositionAnchor(
    val sourcePageIndex: Int,
    val sourcePageOffset: Int,
)

private fun MangaReaderUiState.currentPositionAnchor(): MangaPositionAnchor? {
    val currentPages = spreads.getOrNull(spreadIndex)?.pages ?: return null
    val sourcePageIndex = currentPages
        .flatMap(MangaPage::sourcePageIndexes)
        .minOrNull()
        ?: return null
    val currentPage = pages.firstOrNull { page ->
        currentPages.any { it.index == page.index } && sourcePageIndex in page.sourcePageIndexes
    } ?: return null
    val displayPageIndex = pages.indexOfFirst { it.index == currentPage.index }
    val sourcePageOffset = pages
        .take(displayPageIndex.coerceAtLeast(0))
        .count { sourcePageIndex in it.sourcePageIndexes }
    return MangaPositionAnchor(sourcePageIndex, sourcePageOffset)
}

private fun List<MangaSpread>.findSpreadIndex(
    pages: List<MangaPage>,
    anchor: MangaPositionAnchor?,
): Int {
    if (anchor == null) return 0
    val matchingPages = pages.filter { anchor.sourcePageIndex in it.sourcePageIndexes }
    val targetPage = matchingPages.getOrNull(
        anchor.sourcePageOffset.coerceIn(0, (matchingPages.size - 1).coerceAtLeast(0))
    ) ?: return 0
    val index = indexOfFirst { spread ->
        spread.pages.any { it.index == targetPage.index }
    }
    return index.coerceAtLeast(0)
}

private fun MangaReaderUiState.toReaderPosition(): ReaderPosition? {
    val currentSpread = spreads.getOrNull(spreadIndex) ?: return null
    val volumeIndex = volumes.indexOfFirst { it.id == selectedVolumeId }
    if (volumeIndex < 0) return null
    val sourcePageIndexes = currentSpread.pages.flatMap(MangaPage::sourcePageIndexes)
    val sourcePageIndex = sourcePageIndexes.minOrNull() ?: return null
    val maxSourcePageIndex = pages
        .flatMap(MangaPage::sourcePageIndexes)
        .maxOrNull()
        ?.coerceAtLeast(0)
        ?: 0
    val furthestSourcePageIndex = sourcePageIndexes.maxOrNull() ?: sourcePageIndex
    val contentProgress = if (maxSourcePageIndex == 0) {
        if (0 in sourcePageIndexes) 1f else 0f
    } else {
        (furthestSourcePageIndex.toFloat() / maxSourcePageIndex).coerceIn(0f, 1f)
    }
    val currentPage = pages.first { page ->
        currentSpread.pages.any { it.index == page.index } &&
            sourcePageIndex in page.sourcePageIndexes
    }
    val displayPageIndex = pages.indexOfFirst { it.index == currentPage.index }
    val sourcePageOffset = pages
        .take(displayPageIndex.coerceAtLeast(0))
        .count { sourcePageIndex in it.sourcePageIndexes }

    return ReaderPosition(
        bookId = bookId,
        contentId = selectedVolumeId,
        contentTitle = selectedVolumeTitle,
        contentRevision = contentRevision,
        anchorIndex = sourcePageIndex,
        anchorOffsetPx = sourcePageOffset.toFloat(),
        contentProgress = contentProgress,
        bookProgress = if (volumes.isEmpty()) {
            contentProgress
        } else {
            (volumeIndex + contentProgress) / volumes.size
        },
    )
}
