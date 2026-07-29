package app.koyomi.android

import app.koyomi.android.data.ReaderStartupRoute
import app.koyomi.android.data.ReaderStartupRouteStore
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ReaderStartupCoordinatorTest {
    @Test
    fun resumesTheServerCurrentBookOnlyWhenThePreviousRouteWasReader() = runBlocking {
        val store = FakeReaderStartupRouteStore(ReaderStartupRoute.Reader)
        var currentBookLoads = 0
        val coordinator = ReaderStartupCoordinator(store) {
            currentBookLoads += 1
            "book-1"
        }

        assertEquals("book-1", coordinator.resolveBookIdToResume())
        assertEquals(ReaderStartupRoute.Reader, store.route)
        assertNull(coordinator.resolveBookIdToResume())
        assertEquals(1, currentBookLoads)
    }

    @Test
    fun skipsStartupResolutionAfterTheReaderWasClosedNormally() = runBlocking {
        val store = FakeReaderStartupRouteStore(ReaderStartupRoute.Home)
        var currentBookLoads = 0
        val coordinator = ReaderStartupCoordinator(store) {
            currentBookLoads += 1
            "book-1"
        }

        assertNull(coordinator.resolveBookIdToResume())
        assertEquals(0, currentBookLoads)

        coordinator.readerOpened()
        assertEquals(ReaderStartupRoute.Reader, store.route)
        coordinator.readerClosed()
        assertEquals(ReaderStartupRoute.Home, store.route)
    }

    @Test
    fun consumesTheReaderMarkerWhenStartupResolutionFails() = runBlocking {
        val store = FakeReaderStartupRouteStore(ReaderStartupRoute.Reader)
        val coordinator = ReaderStartupCoordinator(store) {
            error("server unavailable")
        }

        assertNull(coordinator.resolveBookIdToResume())
        assertEquals(ReaderStartupRoute.Home, store.route)
    }
}

private class FakeReaderStartupRouteStore(
    var route: ReaderStartupRoute,
) : ReaderStartupRouteStore {
    override fun read(): ReaderStartupRoute = route

    override fun write(route: ReaderStartupRoute) {
        this.route = route
    }
}
