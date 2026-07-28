package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.navigation.AppDestination

internal fun readerDestination(bookType: CatalogBookType): AppDestination =
    when (bookType) {
        CatalogBookType.Epub -> AppDestination.EpubReader
        CatalogBookType.Manga -> AppDestination.MangaReader
    }

internal fun destinationAfterBack(
    destination: AppDestination,
    returnDestination: AppDestination,
): AppDestination = when (destination) {
    AppDestination.EpubReader,
    AppDestination.MangaReader,
    -> AppDestination.BookDetail
    else -> returnDestination
}
