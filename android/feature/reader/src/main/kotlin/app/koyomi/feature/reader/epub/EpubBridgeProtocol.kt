package app.koyomi.feature.reader.epub

import java.net.URLDecoder
import java.nio.charset.StandardCharsets
import app.koyomi.shared.reader.EpubSelection

sealed interface EpubBridgeEvent {
    data class Ready(
        val pageCount: Int,
        val layoutDurationMs: Int,
        val paragraphCount: Int,
        val viewportWidth: Int,
        val viewportHeight: Int,
        val contentWidth: Int,
        val contentHeight: Int,
    ) : EpubBridgeEvent

    data class Progress(
        val pageIndex: Int,
        val pageCount: Int,
        val paragraphIndex: Int,
        val paragraphOffsetPx: Float,
        val chapterProgress: Float,
    ) : EpubBridgeEvent

    data class SelectionChanged(val selection: EpubSelection) : EpubBridgeEvent
    data object SelectionCleared : EpubBridgeEvent
    data class InternalNavigation(
        val chapterId: String,
        val fragment: String?,
    ) : EpubBridgeEvent
    data object TargetFragmentApplied : EpubBridgeEvent
    data object FullscreenToggleRequested : EpubBridgeEvent
    data object ReaderUiToggleRequested : EpubBridgeEvent
    data object ReaderActivity : EpubBridgeEvent
    data object ReaderUiHideRequested : EpubBridgeEvent
    data object PreviousPageRequested : EpubBridgeEvent
    data object NextPageRequested : EpubBridgeEvent
    data class NavigationBlocked(val url: String) : EpubBridgeEvent
    data object RendererGone : EpubBridgeEvent
}

fun parseEpubBridgeMessage(message: String): EpubBridgeEvent? {
    val parts = message.split('|', limit = 8)

    return when (parts.firstOrNull()) {
        "ready" -> EpubBridgeEvent.Ready(
            pageCount = parts.getOrNull(1)?.toIntOrNull() ?: return null,
            layoutDurationMs = parts.getOrNull(2)?.toIntOrNull() ?: return null,
            paragraphCount = parts.getOrNull(3)?.toIntOrNull() ?: return null,
            viewportWidth = parts.getOrNull(4)?.toIntOrNull() ?: return null,
            viewportHeight = parts.getOrNull(5)?.toIntOrNull() ?: return null,
            contentWidth = parts.getOrNull(6)?.toIntOrNull() ?: return null,
            contentHeight = parts.getOrNull(7)?.toIntOrNull() ?: return null,
        )
        "progress" -> EpubBridgeEvent.Progress(
            pageIndex = parts.getOrNull(1)?.toIntOrNull() ?: return null,
            pageCount = parts.getOrNull(2)?.toIntOrNull() ?: return null,
            paragraphIndex = parts.getOrNull(3)?.toIntOrNull() ?: return null,
            paragraphOffsetPx = parts.getOrNull(4)?.toFloatOrNull() ?: return null,
            chapterProgress = parts.getOrNull(5)?.toFloatOrNull() ?: return null,
        )
        "selection" -> EpubBridgeEvent.SelectionChanged(
            EpubSelection(
                startPage = parts.getOrNull(1)?.toIntOrNull() ?: return null,
                endPage = parts.getOrNull(2)?.toIntOrNull() ?: return null,
                text = parts.getOrNull(3)?.decodeComponent() ?: return null,
                leftPx = parts.getOrNull(4)?.toFloatOrNull() ?: 0f,
                topPx = parts.getOrNull(5)?.toFloatOrNull() ?: 0f,
                rightPx = parts.getOrNull(6)?.toFloatOrNull() ?: 0f,
                bottomPx = parts.getOrNull(7)?.toFloatOrNull() ?: 0f,
            ),
        )
        "selection-cleared" -> EpubBridgeEvent.SelectionCleared
        "internal" -> EpubBridgeEvent.InternalNavigation(
            chapterId = parts.getOrNull(1)?.decodeComponent() ?: return null,
            fragment = parts.getOrNull(2)
                ?.takeIf(String::isNotEmpty)
                ?.decodeComponent(),
        )
        "fragment-applied" -> EpubBridgeEvent.TargetFragmentApplied
        "fullscreen-toggle" -> EpubBridgeEvent.FullscreenToggleRequested
        "ui-toggle" -> EpubBridgeEvent.ReaderUiToggleRequested
        "reader-activity" -> EpubBridgeEvent.ReaderActivity
        "ui-hide" -> EpubBridgeEvent.ReaderUiHideRequested
        "previous-page" -> EpubBridgeEvent.PreviousPageRequested
        "next-page" -> EpubBridgeEvent.NextPageRequested
        "blocked" -> EpubBridgeEvent.NavigationBlocked(
            url = parts.getOrNull(1)?.decodeComponent() ?: return null,
        )
        else -> null
    }
}

private fun String.decodeComponent(): String =
    URLDecoder.decode(this, StandardCharsets.UTF_8.name())
