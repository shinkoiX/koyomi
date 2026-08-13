package app.koyomi.android

import app.koyomi.android.data.ReaderStartupRoute
import app.koyomi.android.data.ReaderStartupRouteStore
import app.koyomi.android.data.ReaderStartupState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ReaderStartupCoordinatorTest {
    @Test
    fun resumesTheLocallyStoredBookOnlyWhenThePreviousRouteWasReader() {
        val store = FakeReaderStartupRouteStore(
            ReaderStartupState(ReaderStartupRoute.Reader, "book-1"),
        )
        val coordinator = ReaderStartupCoordinator(store)

        assertEquals(true, coordinator.hasPendingReaderResume)
        assertEquals("book-1", coordinator.resolveBookIdToResume())
        assertEquals(false, coordinator.hasPendingReaderResume)
        assertEquals(ReaderStartupRoute.Reader, store.state.route)
        assertNull(coordinator.resolveBookIdToResume())
    }

    @Test
    fun skipsStartupResolutionAfterTheReaderWasClosedNormally() {
        val store = FakeReaderStartupRouteStore(ReaderStartupState(ReaderStartupRoute.Home))
        val coordinator = ReaderStartupCoordinator(store)

        assertEquals(false, coordinator.hasPendingReaderResume)
        assertNull(coordinator.resolveBookIdToResume())

        coordinator.readerOpened("book-2")
        assertEquals(
            ReaderStartupState(ReaderStartupRoute.Reader, "book-2"),
            store.state,
        )
        coordinator.readerClosed()
        assertEquals(ReaderStartupState(ReaderStartupRoute.Home), store.state)
    }

    @Test
    fun ignoresAReaderMarkerWithoutABookId() {
        val store = FakeReaderStartupRouteStore(ReaderStartupState(ReaderStartupRoute.Reader))
        val coordinator = ReaderStartupCoordinator(store)

        assertEquals(false, coordinator.hasPendingReaderResume)
        assertNull(coordinator.resolveBookIdToResume())
        assertEquals(ReaderStartupState(ReaderStartupRoute.Home), store.state)
    }
}

private class FakeReaderStartupRouteStore(
    var state: ReaderStartupState,
) : ReaderStartupRouteStore {
    override fun read(): ReaderStartupState = state

    override fun write(state: ReaderStartupState) {
        this.state = state
    }
}
