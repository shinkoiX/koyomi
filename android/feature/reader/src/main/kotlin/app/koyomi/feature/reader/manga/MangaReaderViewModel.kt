package app.koyomi.feature.reader.manga

import androidx.lifecycle.ViewModel
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.MangaSpread
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSeriesVolumeItem
import app.koyomi.shared.reader.nextMangaSpreadIndex
import app.koyomi.shared.reader.resolve
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class MangaReaderUiState(
    val bookId: String = "",
    val title: String = "",
    val author: String = "",
    val contentRevision: String = "",
    val restoreToken: String? = null,
    val volumes: List<ReaderContentItem> = emptyList(),
    val selectedVolumeId: String = "",
    val selectedVolumeTitle: String = "",
    val previousVolumeId: String? = null,
    val nextVolumeId: String? = null,
    val pendingVolumeId: String? = null,
    val pages: List<MangaPage> = emptyList(),
    val pageCount: Int = 0,
    val readingMode: MangaReadingMode = MangaReadingMode.PageTurn,
    val pageLayout: MangaPageLayout = MangaPageLayout.Adaptive,
    val readingDirection: MangaReadingDirection = MangaReadingDirection.RightToLeft,
    val includeCoverInDoublePage: Boolean = false,
    val backgroundColor: MangaBackgroundColor = MangaBackgroundColor.Black,
    val pageScale: Int = 100,
    val viewportWidthDp: Float = 0f,
    val spreads: List<MangaSpread> = emptyList(),
    val spreadIndex: Int = 0,
    val position: ReaderPosition? = null,
    val isVolumesOpen: Boolean = false,
    val isSettingsOpen: Boolean = false,
    val series: List<ReaderSeriesVolumeItem> = emptyList(),
)

internal fun MangaReaderUiState.matchesPublication(publication: MangaPublication?): Boolean =
    publication == null || (
        bookId == publication.bookId &&
            contentRevision == publication.contentRevision &&
            selectedVolumeId == publication.selectedVolumeId &&
            restoreToken == publication.restoreToken &&
            pages == publication.pages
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
            val shouldApplyRestore = !isSameContent ||
                publication.restoreToken != null &&
                publication.restoreToken != current.restoreToken
            val restorePosition = if (!shouldApplyRestore) {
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
            val spreads = publication.pages.map { MangaSpread(listOf(it)) }
            current.copy(
                bookId = publication.bookId,
                title = publication.title,
                author = publication.author,
                contentRevision = publication.contentRevision,
                restoreToken = publication.restoreToken,
                volumes = publication.volumes,
                selectedVolumeId = publication.selectedVolumeId,
                selectedVolumeTitle = publication.selectedVolumeTitle,
                pendingVolumeId = current.pendingVolumeId?.takeIf { target ->
                    val offset = if (target == current.nextVolumeId) 1 else -1
                    isSameContent && publication.volumes.getOrNull(volumeIndex + offset)?.id == target
                },
                previousVolumeId = publication.volumes.getOrNull(volumeIndex - 1)?.id,
                nextVolumeId = publication.volumes.getOrNull(volumeIndex + 1)?.id,
                pages = publication.pages,
                pageCount = publication.pages.size,
                spreads = spreads,
                spreadIndex = spreads.findSpreadIndex(publication.pages, restorePosition),
                position = if (shouldApplyRestore) publication.restoredPosition else current.position,
                series = publication.series,
            )
        }
    }

    fun requestVolumeChange(id: String) {
        mutableState.update { current ->
            if (current.pendingVolumeId == null && (id == current.nextVolumeId || id == current.previousVolumeId)) {
                current.copy(pendingVolumeId = id)
            } else current
        }
    }

    fun dismissVolumeChange() {
        mutableState.update { it.copy(pendingVolumeId = null) }
    }

    fun confirmVolumeChange(): String? {
        val id = state.value.pendingVolumeId ?: return null
        dismissVolumeChange()
        return id
    }

    fun setReadingMode(readingMode: MangaReadingMode) {
        mutableState.update { current -> current.copy(readingMode = readingMode) }
    }

    fun setAppearance(
        appearance: MangaReaderAppearanceSettings = mangaReaderAppearanceDefaults,
    ): MangaReaderRequestOptions {
        mutableState.update { current ->
            current.copy(
                readingMode = appearance.readingMode,
                pageLayout = appearance.pageLayoutMode,
                readingDirection = appearance.pageTurnDirection,
                includeCoverInDoublePage = appearance.doublePageIncludesCover,
                backgroundColor = appearance.backgroundColor,
                pageScale = appearance.pageScale,
            )
        }
        return readerRequestOptions()
    }

    fun setPageLayout(pageLayout: MangaPageLayout): MangaReaderRequestOptions =
        updateRequestOptions { current -> current.copy(pageLayout = pageLayout) }

    fun setReadingDirection(
        readingDirection: MangaReadingDirection,
    ): MangaReaderRequestOptions =
        updateRequestOptions { current -> current.copy(readingDirection = readingDirection) }

    fun setIncludeCoverInDoublePage(include: Boolean): MangaReaderRequestOptions =
        updateRequestOptions { current -> current.copy(includeCoverInDoublePage = include) }

    fun setViewportWidth(viewportWidthDp: Float): MangaReaderRequestOptions {
        if (mutableState.value.viewportWidthDp == viewportWidthDp) {
            return readerRequestOptions()
        }
        mutableState.update { current -> current.copy(viewportWidthDp = viewportWidthDp) }
        return readerRequestOptions()
    }

    fun showSettings(show: Boolean) {
        mutableState.update { current -> current.copy(isSettingsOpen = show) }
    }

    fun showVolumes(show: Boolean) {
        mutableState.update { current -> current.copy(isVolumesOpen = show) }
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

    fun currentPosition(): ReaderPosition? =
        mutableState.value.toReaderPosition() ?: mutableState.value.position

    fun endPosition(): ReaderPosition? {
        val current = mutableState.value
        val lastSpreadIndex = current.spreads.lastIndex
        if (lastSpreadIndex < 0) return currentPosition()
        return current.copy(spreadIndex = lastSpreadIndex, position = null).toReaderPosition()
            ?: currentPosition()
    }

    fun readerRequestOptions(): MangaReaderRequestOptions {
        val current = mutableState.value
        val resolvedPageLayout = current.pageLayout.resolve(current.viewportWidthDp)
        return MangaReaderRequestOptions(
            pageLayout = resolvedPageLayout,
            readingDirection = current.readingDirection,
            includeCoverInDoublePage = current.includeCoverInDoublePage &&
                resolvedPageLayout == MangaResolvedPageLayout.Double,
        )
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

    private fun updateRequestOptions(
        transform: (MangaReaderUiState) -> MangaReaderUiState,
    ): MangaReaderRequestOptions {
        mutableState.update(transform)
        return readerRequestOptions()
    }
}

private data class MangaPositionAnchor(
    val sourcePageIndex: Int,
    val sourcePageOffset: Int,
)

private fun MangaReaderUiState.currentPositionAnchor(): MangaPositionAnchor? {
    val currentPages = spreads.getOrNull(spreadIndex)?.pages ?: return null
    val indexes = currentPages.flatMap(MangaPage::sourcePageIndexes)
    val sourcePageIndex = position?.anchorIndex?.takeIf { it in indexes } ?: indexes.minOrNull() ?: return null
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
    val sourcePageIndex = position?.anchorIndex?.takeIf { it in sourcePageIndexes }
        ?: sourcePageIndexes.minOrNull() ?: return null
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
