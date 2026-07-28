package app.koyomi.shared.navigation

enum class AppDestination {
    Home,
    Library,
    Favorites,
    Shelves,
    ShelfDetail,
    CollectionDetail,
    BookDetail,
    Settings,
    EpubReader,
    MangaReader,
}

fun AppDestination.isPrimary(): Boolean =
    this == AppDestination.Home ||
        this == AppDestination.Library ||
        this == AppDestination.Favorites
