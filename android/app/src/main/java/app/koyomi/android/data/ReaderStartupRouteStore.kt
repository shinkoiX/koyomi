package app.koyomi.android.data

import android.content.Context

internal enum class ReaderStartupRoute {
    Home,
    Reader,
}

internal data class ReaderStartupState(
    val route: ReaderStartupRoute,
    val bookId: String? = null,
)

internal interface ReaderStartupRouteStore {
    fun read(): ReaderStartupState

    fun write(state: ReaderStartupState)
}

internal class PreferencesReaderStartupRouteStore(
    context: Context,
) : ReaderStartupRouteStore {
    private val preferences = context.getSharedPreferences(
        "reader_startup_route",
        Context.MODE_PRIVATE,
    )

    override fun read(): ReaderStartupState =
        if (preferences.getString(RouteKey, HomeValue) == ReaderValue) {
            ReaderStartupState(
                route = ReaderStartupRoute.Reader,
                bookId = preferences.getString(BookIdKey, null),
            )
        } else {
            ReaderStartupState(ReaderStartupRoute.Home)
        }

    override fun write(state: ReaderStartupState) {
        preferences.edit()
            .putString(
                RouteKey,
                when (state.route) {
                    ReaderStartupRoute.Home -> HomeValue
                    ReaderStartupRoute.Reader -> ReaderValue
                },
            )
            .putString(BookIdKey, state.bookId)
            .apply()
    }

    private companion object {
        const val BookIdKey = "book_id"
        const val RouteKey = "route"
        const val HomeValue = "home"
        const val ReaderValue = "reader"
    }
}
