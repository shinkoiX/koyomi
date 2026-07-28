package app.koyomi.feature.catalog

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.core.designsystem.KoyomiTopLevelDestination

@Composable
fun CatalogGridScreen(
    title: String,
    books: List<CatalogBook>,
    collections: List<CatalogCollection>,
    navigation: KoyomiAppNavigation,
    onAction: (CatalogAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    KoyomiAppShell(
        navigation = navigation,
        modifier = modifier,
    ) {
        LazyVerticalGrid(
            columns = GridCells.Adaptive(minSize = 136.dp),
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = KoyomiSizes.PageMaxWidth),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = KoyomiSpacing.PageVertical,
                end = KoyomiSpacing.PageHorizontal,
                bottom = 132.dp,
            ),
            horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
            verticalArrangement = Arrangement.spacedBy(32.dp),
        ) {
            item(
                key = "title",
                span = { GridItemSpan(maxLineSpan) },
            ) {
                Text(
                    text = title,
                    color = KoyomiColors.FgPrimary,
                    style = MaterialTheme.typography.headlineMedium,
                )
            }
            items(
                items = collections,
                key = { collection -> "collection:${collection.id}" },
            ) { collection ->
                CatalogCollectionCard(
                    collection = collection,
                    onOpen = { onAction(CatalogAction.OpenCollection(collection.id)) },
                )
            }
            items(
                items = books,
                key = { book -> "book:${book.id}" },
            ) { book ->
                CatalogBookCard(
                    book = book,
                    onOpen = { onAction(CatalogAction.OpenBook(book.id)) },
                    onToggleFavorite = { onAction(CatalogAction.ToggleFavorite(book.id)) },
                )
            }
        }
    }
}

private fun previewNavigation(selected: KoyomiTopLevelDestination) = KoyomiAppNavigation(
    selected = selected,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)

@Preview(name = "Library Phone", widthDp = 393, heightDp = 873, showBackground = true)
@Composable
private fun LibraryPhonePreview() {
    KoyomiTheme {
        CatalogGridScreen(
            title = "Library",
            books = CatalogFixtures.populated.books,
            collections = CatalogFixtures.populated.collections,
            navigation = previewNavigation(KoyomiTopLevelDestination.Library),
            onAction = {},
        )
    }
}

@Preview(name = "Favorites Tablet", widthDp = 1024, heightDp = 800, showBackground = true)
@Composable
private fun FavoritesTabletPreview() {
    KoyomiTheme {
        CatalogGridScreen(
            title = "Favorites",
            books = CatalogFixtures.populated.favoriteBooks,
            collections = emptyList(),
            navigation = previewNavigation(KoyomiTopLevelDestination.Favorites),
            onAction = {},
        )
    }
}

@Preview(name = "Library Landscape", widthDp = 873, heightDp = 393, showBackground = true)
@Composable
private fun LibraryLandscapePreview() {
    KoyomiTheme {
        CatalogGridScreen(
            title = "Library",
            books = CatalogFixtures.populated.books,
            collections = CatalogFixtures.populated.collections,
            navigation = previewNavigation(KoyomiTopLevelDestination.Library),
            onAction = {},
        )
    }
}
