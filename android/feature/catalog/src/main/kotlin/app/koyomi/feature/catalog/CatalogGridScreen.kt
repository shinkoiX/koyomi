package app.koyomi.feature.catalog

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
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
    emptyDescription: String = "Books will appear here after your catalog synchronizes.",
    emptyActionLabel: String? = null,
    emptyTitle: String = "No books yet",
    onBack: (() -> Unit)? = null,
    onEmptyAction: () -> Unit = {},
    pendingCompletedBookIds: Set<String> = emptySet(),
    pendingFavoriteBookIds: Set<String> = emptySet(),
    subtitle: String? = null,
    modifier: Modifier = Modifier,
) {
    var selectedBookIds by rememberSaveable(title, subtitle) {
        mutableStateOf(emptyList<String>())
    }
    val selectedBooks = books.filter { it.id in selectedBookIds }
    KoyomiAppShell(
        navigation = navigation,
        modifier = modifier,
        hideFloatingNavigation = selectedBookIds.isNotEmpty(),
    ) {
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val columnCount = catalogGridColumnCount(maxWidth)
            Box(modifier = Modifier.fillMaxSize()) {
                LazyVerticalGrid(
                    columns = GridCells.Fixed(columnCount),
                    modifier = Modifier
                        .widthIn(max = KoyomiSizes.PageMaxWidth)
                        .fillMaxSize(),
                    contentPadding = PaddingValues(
                        start = KoyomiSpacing.PageHorizontal,
                        top = KoyomiSpacing.PageVertical,
                        end = KoyomiSpacing.PageHorizontal,
                        bottom = KoyomiSpacing.PageVertical,
                    ),
                    horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
                    verticalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
                ) {
                    item(
                        key = "title",
                        span = { GridItemSpan(maxLineSpan) },
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            if (onBack != null) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                                    contentDescription = "Back",
                                    modifier = Modifier.clickable(onClick = onBack),
                                    tint = KoyomiColors.FgTertiary,
                                )
                                Spacer(Modifier.width(16.dp))
                            }
                            Column {
                                Text(
                                    text = title,
                                    color = KoyomiColors.FgPrimary,
                                    style = if (onBack == null) {
                                        MaterialTheme.typography.headlineMedium
                                    } else {
                                        MaterialTheme.typography.titleLarge
                                    },
                                )
                                if (subtitle != null) {
                                    Text(
                                        text = subtitle,
                                        color = KoyomiColors.FgSecondary,
                                        style = MaterialTheme.typography.bodyMedium,
                                    )
                                }
                            }
                        }
                    }
                    if (collections.isEmpty() && books.isEmpty()) {
                        item(
                            key = "empty",
                            span = { GridItemSpan(maxLineSpan) },
                        ) {
                            CatalogEmptyState(
                                title = emptyTitle,
                                description = emptyDescription,
                                actionLabel = emptyActionLabel,
                                onAction = onEmptyAction,
                            )
                        }
                    }
                    items(
                        items = collections,
                        key = { collection -> "collection:${collection.shelfId}:${collection.id}" },
                    ) { collection ->
                        CatalogCollectionCard(
                            collection = collection,
                            onOpen = {
                                onAction(
                                    CatalogAction.OpenCollection(
                                        shelfId = collection.shelfId,
                                        collectionId = collection.id,
                                    ),
                                )
                            },
                        )
                    }
                    items(
                        items = books,
                        key = { book -> "book:${book.id}" },
                    ) { book ->
                        CatalogBookCard(
                            book = book,
                            isCompletedPending = book.id in pendingCompletedBookIds,
                            isFavoritePending = book.id in pendingFavoriteBookIds,
                            isSelected = book.id in selectedBookIds,
                            selectionMode = selectedBookIds.isNotEmpty(),
                            onOpen = {
                                if (selectedBookIds.isEmpty()) {
                                    onAction(CatalogAction.OpenBook(book.id))
                                } else {
                                    selectedBookIds = selectedBookIds.toggle(book.id)
                                }
                            },
                            onSelect = {
                                selectedBookIds = selectedBookIds.toggle(book.id)
                            },
                            onToggleCompleted = {
                                onAction(CatalogAction.ToggleCompleted(book.id))
                            },
                            onToggleFavorite = {
                                onAction(CatalogAction.ToggleFavorite(book.id))
                            },
                        )
                    }
                }
                if (selectedBooks.isNotEmpty()) {
                    CatalogSelectionBar(
                        books = selectedBooks,
                        allBookIds = books.map(CatalogBook::id),
                        isPending = selectedBooks.any {
                            it.id in pendingCompletedBookIds || it.id in pendingFavoriteBookIds
                        },
                        onClear = { selectedBookIds = emptyList() },
                        onSetCompleted = { completed ->
                            onAction(
                                CatalogAction.SetCompleted(
                                    bookIds = selectedBooks.map(CatalogBook::id),
                                    completed = completed,
                                ),
                            )
                        },
                        onSetFavorite = { favorite ->
                            onAction(
                                CatalogAction.SetFavorite(
                                    bookIds = selectedBooks.map(CatalogBook::id),
                                    favorite = favorite,
                                ),
                            )
                        },
                        onToggleCurrentPage = {
                            selectedBookIds = if (selectedBookIds.size == books.size) {
                                emptyList()
                            } else {
                                books.map(CatalogBook::id)
                            }
                        },
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(16.dp),
                    )
                }
            }
        }
    }
}

private fun List<String>.toggle(bookId: String): List<String> =
    if (bookId in this) this - bookId else this + bookId

@Composable
internal fun CatalogEmptyState(
    title: String,
    description: String,
    actionLabel: String? = null,
    onAction: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        color = KoyomiColors.SurfaceMuted,
        shape = androidx.compose.foundation.shape.RoundedCornerShape(KoyomiRadii.Dialog),
    ) {
        Column(
            modifier = Modifier.padding(40.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = title,
                color = KoyomiColors.FgPrimary,
                style = MaterialTheme.typography.titleLarge,
            )
            Spacer(Modifier.height(12.dp))
            Text(
                text = description,
                color = KoyomiColors.FgSecondary,
                style = MaterialTheme.typography.bodyMedium,
            )
            if (actionLabel != null) {
                Spacer(Modifier.height(20.dp))
                Button(onClick = onAction) {
                    Text(actionLabel)
                }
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
            title = "Favorite",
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
