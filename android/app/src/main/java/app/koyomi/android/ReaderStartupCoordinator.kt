package app.koyomi.android

import app.koyomi.android.data.ReaderStartupRoute
import app.koyomi.android.data.ReaderStartupRouteStore

internal class ReaderStartupCoordinator(
    private val routeStore: ReaderStartupRouteStore,
    private val loadCurrentReadingBookId: suspend () -> String?,
) {
    private var startupRoute = routeStore.read()

    suspend fun resolveBookIdToResume(): String? {
        if (startupRoute != ReaderStartupRoute.Reader) return null
        startupRoute = ReaderStartupRoute.Home
        val bookId = runCatching { loadCurrentReadingBookId() }.getOrNull()
        routeStore.write(
            if (bookId == null) ReaderStartupRoute.Home else ReaderStartupRoute.Reader,
        )
        return bookId
    }

    fun readerOpened() {
        routeStore.write(ReaderStartupRoute.Reader)
    }

    fun readerClosed() {
        routeStore.write(ReaderStartupRoute.Home)
    }
}
