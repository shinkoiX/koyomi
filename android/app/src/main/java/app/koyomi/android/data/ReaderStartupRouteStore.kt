package app.koyomi.android.data

import android.content.Context

internal enum class ReaderStartupRoute {
    Home,
    Reader,
}

internal interface ReaderStartupRouteStore {
    fun read(): ReaderStartupRoute

    fun write(route: ReaderStartupRoute)
}

internal class PreferencesReaderStartupRouteStore(
    context: Context,
) : ReaderStartupRouteStore {
    private val preferences = context.getSharedPreferences(
        "reader_startup_route",
        Context.MODE_PRIVATE,
    )

    override fun read(): ReaderStartupRoute =
        if (preferences.getString(RouteKey, HomeValue) == ReaderValue) {
            ReaderStartupRoute.Reader
        } else {
            ReaderStartupRoute.Home
        }

    override fun write(route: ReaderStartupRoute) {
        preferences.edit()
            .putString(
                RouteKey,
                when (route) {
                    ReaderStartupRoute.Home -> HomeValue
                    ReaderStartupRoute.Reader -> ReaderValue
                },
            )
            .apply()
    }

    private companion object {
        const val RouteKey = "route"
        const val HomeValue = "home"
        const val ReaderValue = "reader"
    }
}
