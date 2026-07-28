package app.koyomi.feature.reader.epub

import androidx.lifecycle.ViewModel
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.EpubSelection
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class EpubReaderCommandType {
    Previous,
    Next,
    SelectAcrossPages,
    TestBlockedNavigation,
}

data class EpubReaderCommand(
    val sequence: Int,
    val type: EpubReaderCommandType,
)

data class EpubReaderUiState(
    val title: String = "The Lantern Library",
    val author: String = "Local renderer fixture",
    val chapterTitle: String = "EPUB layout laboratory",
    val contentRevision: String = "local-risk-fixture",
    val paragraphs: List<String>? = null,
    val direction: EpubReadingDirection = EpubReadingDirection.Horizontal,
    val mode: EpubReadingMode = EpubReadingMode.Scroll,
    val pageIndex: Int = 0,
    val pageCount: Int = 1,
    val layoutDurationMs: Int = 0,
    val paragraphCount: Int = 72,
    val viewportWidth: Int = 0,
    val viewportHeight: Int = 0,
    val contentWidth: Int = 0,
    val contentHeight: Int = 0,
    val selection: EpubSelection? = null,
    val blockedNavigation: String? = null,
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
            current.copy(
                title = publication.title,
                author = publication.author,
                chapterTitle = publication.chapterTitle,
                contentRevision = publication.contentRevision,
                paragraphs = publication.paragraphs,
                paragraphCount = publication.paragraphs.size,
                pageIndex = 0,
                selection = null,
            )
        }
    }

    fun setDirection(direction: EpubReadingDirection) {
        mutableState.update { current ->
            current.copy(direction = direction, selection = null, pageIndex = 0)
        }
    }

    fun setMode(mode: EpubReadingMode) {
        mutableState.update { current ->
            current.copy(mode = mode, selection = null, pageIndex = 0)
        }
    }

    fun toggleStressPublication() {
        mutableState.update { current ->
            current.copy(
                paragraphCount = if (current.paragraphCount > 72) 72 else 2_000,
                selection = null,
                pageIndex = 0,
            )
        }
    }

    fun showSettings(show: Boolean) {
        mutableState.update { current -> current.copy(isSettingsOpen = show) }
    }

    fun previousPage() = issue(EpubReaderCommandType.Previous)

    fun nextPage() = issue(EpubReaderCommandType.Next)

    fun selectAcrossPages() = issue(EpubReaderCommandType.SelectAcrossPages)

    fun testBlockedNavigation() = issue(EpubReaderCommandType.TestBlockedNavigation)

    fun onBridgeEvent(event: EpubBridgeEvent) {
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
                is EpubBridgeEvent.Progress -> current.copy(
                    pageIndex = event.pageIndex,
                    pageCount = event.pageCount,
                )
                is EpubBridgeEvent.SelectionChanged -> current.copy(
                    selection = event.selection,
                    blockedNavigation = null,
                )
                EpubBridgeEvent.SelectionCleared -> current.copy(selection = null)
                is EpubBridgeEvent.NavigationBlocked -> current.copy(
                    blockedNavigation = event.url,
                    selection = null,
                )
                EpubBridgeEvent.RendererGone -> current.copy(isRendererReady = false)
            }
        }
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
