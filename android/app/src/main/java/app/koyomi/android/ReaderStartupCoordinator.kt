package app.koyomi.android

import app.koyomi.android.data.ReaderStartupRoute
import app.koyomi.android.data.ReaderStartupRouteStore
import app.koyomi.android.data.ReaderStartupState

internal class ReaderStartupCoordinator(
    private val routeStore: ReaderStartupRouteStore,
) {
    private var startupState = routeStore.read()

    val hasPendingReaderResume: Boolean
        get() = startupState.route == ReaderStartupRoute.Reader && startupState.bookId != null

    fun peekBookIdToResume(): String? =
        startupState.bookId?.takeIf { startupState.route == ReaderStartupRoute.Reader }

    fun resolveBookIdToResume(): String? {
        val state = startupState
        startupState = ReaderStartupState(ReaderStartupRoute.Home)
        val bookId = state.bookId?.takeIf { state.route == ReaderStartupRoute.Reader }
        if (state.route == ReaderStartupRoute.Reader && bookId == null) {
            routeStore.write(ReaderStartupState(ReaderStartupRoute.Home))
        }
        return bookId
    }

    fun readerOpened(bookId: String) {
        routeStore.write(
            ReaderStartupState(
                route = ReaderStartupRoute.Reader,
                bookId = bookId,
            ),
        )
    }

    fun readerClosed() {
        routeStore.write(ReaderStartupState(ReaderStartupRoute.Home))
    }
}
