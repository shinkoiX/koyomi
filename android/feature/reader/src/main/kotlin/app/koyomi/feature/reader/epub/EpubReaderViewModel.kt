package app.koyomi.feature.reader.epub

import androidx.lifecycle.ViewModel
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.EpubSelection
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSeriesVolumeItem
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class EpubReaderCommandType {
    Previous,
    Next,
    GoToPage,
    ClearSelection,
}

data class EpubReaderCommand(
    val sequence: Int,
    val type: EpubReaderCommandType,
    val pageIndex: Int? = null,
)

sealed interface EpubReaderNavigation {
    data object PageTurnIssued : EpubReaderNavigation
    data class Chapter(
        val chapterId: String,
        val target: EpubNavigationTarget,
    ) : EpubReaderNavigation
    data object BookBoundary : EpubReaderNavigation
}

data class EpubReaderUiState(
    val bookId: String = "",
    val title: String = "",
    val author: String = "",
    val chapters: List<ReaderContentItem> = emptyList(),
    val selectedChapterId: String = "",
    val previousChapterId: String? = null,
    val nextChapterId: String? = null,
    val chapterTitle: String = "",
    val contentRevision: String = "",
    val restoreToken: String? = null,
    val paragraphs: List<String>? = null,
    val appearance: EpubReaderAppearanceSettings = epubReaderAppearanceDefaults,
    val pageIndex: Int = 0,
    val pageCount: Int = 1,
    val layoutDurationMs: Int = 0,
    val paragraphCount: Int = 0,
    val viewportWidth: Int = 0,
    val viewportHeight: Int = 0,
    val contentWidth: Int = 0,
    val contentHeight: Int = 0,
    val selection: EpubSelection? = null,
    val blockedNavigation: String? = null,
    val position: ReaderPosition? = null,
    val navigationTarget: EpubNavigationTarget? = null,
    val isContentsOpen: Boolean = false,
    val isSettingsOpen: Boolean = false,
    val series: List<ReaderSeriesVolumeItem> = emptyList(),
    val hasImplicitChaptersOnly: Boolean = false,
    val command: EpubReaderCommand? = null,
) {
    val direction: EpubReadingDirection
        get() = appearance.readingDirection

    val mode: EpubReadingMode
        get() = appearance.readingMode
}

class EpubReaderViewModel : ViewModel() {
    private val mutableState = MutableStateFlow(EpubReaderUiState())
    val state = mutableState.asStateFlow()

    fun setReader(
        publication: EpubPublication?,
        appearance: EpubReaderAppearanceSettings,
    ) {
        mutableState.update { current ->
            current.withPublication(publication).copy(
                appearance = appearance,
                selection = null,
            )
        }
    }

    fun setPublication(publication: EpubPublication?) {
        mutableState.update { current -> current.withPublication(publication) }
    }

    fun setAppearance(appearance: EpubReaderAppearanceSettings) {
        mutableState.update { current ->
            current.copy(appearance = appearance, selection = null)
        }
    }

    fun showSettings(show: Boolean) {
        mutableState.update { current -> current.copy(isSettingsOpen = show) }
    }

    fun showContents(show: Boolean) {
        mutableState.update { current -> current.copy(isContentsOpen = show) }
    }

    fun navigatePrevious(): EpubReaderNavigation {
        val current = mutableState.value
        if (current.mode == EpubReadingMode.PageTurn && current.pageIndex > 0) {
            issue(EpubReaderCommandType.Previous)
            return EpubReaderNavigation.PageTurnIssued
        }
        return current.previousChapterId
            ?.let { EpubReaderNavigation.Chapter(it, EpubNavigationTarget.End) }
            ?: EpubReaderNavigation.BookBoundary
    }

    fun navigateNext(): EpubReaderNavigation {
        val current = mutableState.value
        if (
            current.mode == EpubReadingMode.PageTurn &&
            current.pageIndex + 1 < current.pageCount
        ) {
            issue(EpubReaderCommandType.Next)
            return EpubReaderNavigation.PageTurnIssued
        }
        return current.nextChapterId
            ?.let { EpubReaderNavigation.Chapter(it, EpubNavigationTarget.Start) }
            ?: EpubReaderNavigation.BookBoundary
    }

    fun goToPage(pageIndex: Int) {
        mutableState.update { current ->
            current.copy(
                command = EpubReaderCommand(
                    sequence = (current.command?.sequence ?: 0) + 1,
                    type = EpubReaderCommandType.GoToPage,
                    pageIndex = pageIndex.coerceIn(0, current.pageCount - 1),
                ),
            )
        }
    }

    fun clearSelection() {
        mutableState.update { current ->
            current.copy(
                selection = null,
                command = EpubReaderCommand(
                    sequence = (current.command?.sequence ?: 0) + 1,
                    type = EpubReaderCommandType.ClearSelection,
                ),
            )
        }
    }

    fun onBridgeEvent(event: EpubBridgeEvent): ReaderPosition? {
        var nextPosition: ReaderPosition? = null
        mutableState.update { current ->
            when (event) {
                is EpubBridgeEvent.Ready -> current.copy(
                    pageCount = event.pageCount,
                    layoutDurationMs = event.layoutDurationMs,
                    paragraphCount = event.paragraphCount,
                    viewportWidth = event.viewportWidth,
                    viewportHeight = event.viewportHeight,
                    contentWidth = event.contentWidth,
                    contentHeight = event.contentHeight,
                )
                is EpubBridgeEvent.Progress -> {
                    nextPosition = current.toReaderPosition(event)
                    current.copy(
                        pageIndex = event.pageIndex,
                        pageCount = event.pageCount,
                        position = nextPosition,
                    )
                }
                is EpubBridgeEvent.SelectionChanged -> current.copy(
                    selection = event.selection,
                    blockedNavigation = null,
                )
                EpubBridgeEvent.SelectionCleared -> current.copy(selection = null)
                is EpubBridgeEvent.InternalNavigation -> current
                EpubBridgeEvent.NavigationTargetApplied -> current.copy(navigationTarget = null)
                EpubBridgeEvent.ReaderUiToggleRequested -> current
                EpubBridgeEvent.ReaderActivity -> current
                EpubBridgeEvent.ReaderUiHideRequested -> current
                EpubBridgeEvent.PreviousPageRequested -> current
                EpubBridgeEvent.NextPageRequested -> current
                is EpubBridgeEvent.NavigationBlocked -> current.copy(
                    blockedNavigation = event.url,
                    selection = null,
                )
                EpubBridgeEvent.RendererGone -> current
            }
        }
        return nextPosition
    }

    private fun issue(type: EpubReaderCommandType) {
        mutableState.update { current ->
            current.copy(
                command = EpubReaderCommand(
                    sequence = (current.command?.sequence ?: 0) + 1,
                    type = type,
                ),
            )
        }
    }
}

private fun EpubReaderUiState.withPublication(
    publication: EpubPublication?,
): EpubReaderUiState {
    if (publication == null) return this
    val chapterIndex = publication.chapters
        .indexOfFirst { it.id == publication.selectedChapterId }
    val isSameContent = bookId == publication.bookId &&
        contentRevision == publication.contentRevision &&
        selectedChapterId == publication.selectedChapterId
    val restoredPosition = publication.restoredPosition?.takeIf {
        it.bookId == publication.bookId &&
            it.contentRevision == publication.contentRevision &&
            it.contentId == publication.selectedChapterId
    }
    val shouldApplyRestore = !isSameContent ||
        publication.restoreToken != null && publication.restoreToken != restoreToken
    return copy(
        bookId = publication.bookId,
        title = publication.title,
        author = publication.author,
        chapters = publication.chapters,
        selectedChapterId = publication.selectedChapterId,
        previousChapterId = publication.chapters.getOrNull(chapterIndex - 1)?.id,
        nextChapterId = publication.chapters.getOrNull(chapterIndex + 1)?.id,
        chapterTitle = publication.chapterTitle,
        contentRevision = publication.contentRevision,
        restoreToken = publication.restoreToken,
        paragraphs = publication.paragraphs,
        paragraphCount = publication.paragraphs.size,
        pageIndex = if (shouldApplyRestore) 0 else pageIndex,
        position = if (shouldApplyRestore) restoredPosition else position,
        navigationTarget = publication.navigationTarget,
        series = publication.series,
        hasImplicitChaptersOnly = publication.hasImplicitChaptersOnly,
        selection = null,
    )
}

private fun EpubReaderUiState.toReaderPosition(
    event: EpubBridgeEvent.Progress,
): ReaderPosition? {
    val chapterIndex = chapters.indexOfFirst { it.id == selectedChapterId }
    if (chapterIndex < 0) return null
    val chapterProgress = if (event.pageCount == 1 && position?.bookProgress == 1f) {
        // A one-page final chapter has no scroll distance to express its restored end.
        1f
    } else {
        event.chapterProgress.coerceIn(0f, 1f)
    }

    return ReaderPosition(
        bookId = bookId,
        contentId = selectedChapterId,
        contentTitle = chapterTitle,
        contentRevision = contentRevision,
        anchorIndex = event.paragraphIndex.coerceAtLeast(0),
        anchorOffsetPx = event.paragraphOffsetPx,
        contentProgress = chapterProgress,
        bookProgress = if (chapters.isEmpty()) {
            chapterProgress
        } else {
            (chapterIndex + chapterProgress) / chapters.size
        },
    )
}
