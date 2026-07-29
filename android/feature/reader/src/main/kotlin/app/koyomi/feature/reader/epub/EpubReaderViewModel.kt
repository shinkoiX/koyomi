package app.koyomi.feature.reader.epub

import androidx.lifecycle.ViewModel
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.EpubSelection
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class EpubReaderCommandType {
    Previous,
    Next,
}

data class EpubReaderCommand(
    val sequence: Int,
    val type: EpubReaderCommandType,
)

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
    val paragraphs: List<String>? = null,
    val direction: EpubReadingDirection = EpubReadingDirection.Horizontal,
    val mode: EpubReadingMode = EpubReadingMode.Scroll,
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
    val targetFragment: String? = null,
    val isRendererReady: Boolean = false,
    val isSettingsOpen: Boolean = false,
    val command: EpubReaderCommand? = null,
)

class EpubReaderViewModel : ViewModel() {
    private val mutableState = MutableStateFlow(EpubReaderUiState())
    val state = mutableState.asStateFlow()

    fun setPublication(publication: EpubPublication?) {
        if (publication == null) return
        mutableState.update { current ->
            val chapterIndex = publication.chapters
                .indexOfFirst { it.id == publication.selectedChapterId }
            val isSameContent = current.bookId == publication.bookId &&
                current.contentRevision == publication.contentRevision &&
                current.selectedChapterId == publication.selectedChapterId
            val restoredPosition = publication.restoredPosition?.takeIf {
                it.bookId == publication.bookId &&
                    it.contentRevision == publication.contentRevision &&
                    it.contentId == publication.selectedChapterId
            }
            current.copy(
                bookId = publication.bookId,
                title = publication.title,
                author = publication.author,
                chapters = publication.chapters,
                selectedChapterId = publication.selectedChapterId,
                previousChapterId = publication.chapters.getOrNull(chapterIndex - 1)?.id,
                nextChapterId = publication.chapters.getOrNull(chapterIndex + 1)?.id,
                chapterTitle = publication.chapterTitle,
                contentRevision = publication.contentRevision,
                paragraphs = publication.paragraphs,
                paragraphCount = publication.paragraphs.size,
                pageIndex = if (isSameContent) current.pageIndex else 0,
                position = if (isSameContent) current.position else restoredPosition,
                targetFragment = publication.targetFragment,
                selection = null,
            )
        }
    }

    fun setDirection(direction: EpubReadingDirection) {
        mutableState.update { current ->
            current.copy(direction = direction, selection = null)
        }
    }

    fun setMode(mode: EpubReadingMode) {
        mutableState.update { current ->
            current.copy(mode = mode, selection = null)
        }
    }

    fun showSettings(show: Boolean) {
        mutableState.update { current -> current.copy(isSettingsOpen = show) }
    }

    fun previousPage() = issue(EpubReaderCommandType.Previous)

    fun nextPage() = issue(EpubReaderCommandType.Next)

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
                    isRendererReady = true,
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
                EpubBridgeEvent.TargetFragmentApplied -> current.copy(targetFragment = null)
                is EpubBridgeEvent.NavigationBlocked -> current.copy(
                    blockedNavigation = event.url,
                    selection = null,
                )
                EpubBridgeEvent.RendererGone -> current.copy(isRendererReady = false)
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

private fun EpubReaderUiState.toReaderPosition(
    event: EpubBridgeEvent.Progress,
): ReaderPosition? {
    val chapterIndex = chapters.indexOfFirst { it.id == selectedChapterId }
    if (chapterIndex < 0) return null
    val chapterProgress = event.chapterProgress.coerceIn(0f, 1f)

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
