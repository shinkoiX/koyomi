package app.koyomi.shared.navigation

enum class AppDestination {
    Home,
    Library,
    Favorites,
    Search,
    BookDetail,
    Settings,
}

fun AppDestination.isPrimary(): Boolean =
    this == AppDestination.Home ||
        this == AppDestination.Library ||
        this == AppDestination.Favorites
