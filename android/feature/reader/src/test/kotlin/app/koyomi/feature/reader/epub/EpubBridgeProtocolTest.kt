package app.koyomi.feature.reader.epub

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EpubBridgeProtocolTest {
    @Test
    fun marksExplicitRestoreTokensAsForcedRendererJumps() {
        assertTrue(shouldForceRendererRestore("local-version", "remote-version"))
        assertTrue(shouldForceRendererRestore(null, "remote-version"))
        assertEquals(false, shouldForceRendererRestore("remote-version", "remote-version"))
    }

    @Test
    fun parsesTypedReadyAndProgressMessages() {
        assertEquals(
            EpubBridgeEvent.Ready(14, 8, 72, 393, 873, 5_502, 873),
            parseEpubBridgeMessage("ready|14|8|72|393|873|5502|873"),
        )
        assertEquals(
            EpubBridgeEvent.Progress(3, 14, 8, 12.5f, 0.25f),
            parseEpubBridgeMessage("progress|3|14|8|12.5|0.25"),
        )
    }

    @Test
    fun decodesCrossPageSelectionText() {
        val event = parseEpubBridgeMessage(
            "selection|2|4|across%20pages|40.5|100|260.5|140",
        )

        assertTrue(event is EpubBridgeEvent.SelectionChanged)
        event as EpubBridgeEvent.SelectionChanged
        assertEquals("across pages", event.selection.text)
        assertTrue(event.selection.spansPages)
        assertEquals(40.5f, event.selection.leftPx)
        assertEquals(140f, event.selection.bottomPx)
    }

    @Test
    fun rejectsUnknownOrIncompleteMessages() {
        assertNull(parseEpubBridgeMessage("unknown|1"))
        assertNull(parseEpubBridgeMessage("progress|1"))
    }

    @Test
    fun decodesBlockedNavigationWithoutOpeningTheUrl() {
        assertEquals(
            EpubBridgeEvent.NavigationBlocked("https://example.invalid/reader"),
            parseEpubBridgeMessage("blocked|https%3A%2F%2Fexample.invalid%2Freader"),
        )
    }

    @Test
    fun decodesInternalChapterAndFragmentNavigation() {
        assertEquals(
            EpubBridgeEvent.InternalNavigation("chapter-2", "note 4"),
            parseEpubBridgeMessage("internal|chapter-2|note%204"),
        )
        assertEquals(
            EpubBridgeEvent.NavigationTargetApplied,
            parseEpubBridgeMessage("navigation-applied"),
        )
    }

    @Test
    fun parsesReaderInteractionEvents() {
        assertEquals(
            EpubBridgeEvent.ReaderUiToggleRequested,
            parseEpubBridgeMessage("ui-toggle"),
        )
        assertEquals(EpubBridgeEvent.ReaderActivity, parseEpubBridgeMessage("reader-activity"))
        assertEquals(
            EpubBridgeEvent.ReaderUiHideRequested,
            parseEpubBridgeMessage("ui-hide"),
        )
        assertEquals(
            EpubBridgeEvent.PreviousPageRequested,
            parseEpubBridgeMessage("previous-page"),
        )
        assertEquals(
            EpubBridgeEvent.NextPageRequested,
            parseEpubBridgeMessage("next-page"),
        )
    }
}
