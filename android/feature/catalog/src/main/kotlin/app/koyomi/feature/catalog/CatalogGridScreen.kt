package app.koyomi.feature.catalog

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiLibraryShell
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.core.designsystem.KoyomiTopLevelDestination

@Composable
fun CatalogGridScreen(
    title: String,
    books: List<CatalogBook>,
    collections: List<CatalogCollection>,
    navigation: KoyomiAppNavigation,
    onAction: (CatalogAction) -> Unit,
    emptyDescription: String? = null,
    emptyActionLabel: String? = null,
    emptyTitle: String? = null,
    onBack: (() -> Unit)? = null,
    onEmptyAction: () -> Unit = {},
    pendingCompletedBookIds: Set<String> = emptySet(),
    pendingFavoriteBookIds: Set<String> = emptySet(),
    subtitle: String? = null,
    seriesTitle: String? = null,
    modifier: Modifier = Modifier,
) {
    var selectedBookIds by rememberSaveable(title, subtitle) {
        mutableStateOf(emptyList<String>())
    }
    val selectedBooks = books.filter { it.id in selectedBookIds }
    val gridState = rememberLazyGridState()
    val animationsEnabled = !gridState.isScrollInProgress
    var selectionBarBooks by remember(title, subtitle) {
        mutableStateOf(emptyList<CatalogBook>())
    }
    LaunchedEffect(selectedBooks) {
        if (selectedBooks.isNotEmpty()) selectionBarBooks = selectedBooks
    }
    val resolvedEmptyDescription = emptyDescription
        ?: stringResource(R.string.catalog_no_books_description)
    val resolvedEmptyTitle = emptyTitle ?: stringResource(R.string.catalog_no_books)
    KoyomiLibraryShell(
        navigation = navigation,
        modifier = modifier,
        hideFloatingNavigation = selectedBookIds.isNotEmpty(),
    ) {
        Box(modifier = Modifier.fillMaxSize()) {
            CatalogGrid(title, subtitle, onBack, gridState) {
                if (collections.isEmpty() && books.isEmpty()) {
                    item(
                        key = "empty",
                        span = { GridItemSpan(maxLineSpan) },
                    ) {
                        CatalogEmptyState(
                            title = resolvedEmptyTitle,
                            description = resolvedEmptyDescription,
                            actionLabel = emptyActionLabel,
                            onAction = onEmptyAction,
                        )
                    }
                }
                itemsIndexed(
                    items = collections,
                    key = { _, collection ->
                        "collection:${collection.shelfId}:${collection.id}"
                    },
                ) { index, collection ->
                    CatalogGridEntrance(index, animationsEnabled) {
                        CatalogCollectionCard(
                            collection = collection,
                            staggerIndex = index,
                            animationsEnabled = animationsEnabled,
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
                }
                itemsIndexed(
                    items = books,
                    key = { _, book -> "book:${book.id}" },
                ) { index, book ->
                    CatalogGridEntrance(collections.size + index, animationsEnabled) {
                        CatalogBookCard(
                            book = book,
                            seriesTitle = seriesTitle,
                            animationsEnabled = animationsEnabled,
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
            }
            AnimatedVisibility(
                visible = selectedBooks.isNotEmpty(),
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(16.dp),
                enter = fadeIn(tween(180)) +
                    slideInVertically(tween(180)) { fullHeight -> fullHeight / 3 },
                exit = fadeOut(tween(180)) +
                    slideOutVertically(tween(180)) { fullHeight -> fullHeight / 3 },
                label = "Catalog selection bar",
            ) {
                CatalogSelectionBar(
                    books = selectionBarBooks,
                    allBookIds = books.map(CatalogBook::id),
                    isPending = selectionBarBooks.any {
                        it.id in pendingCompletedBookIds || it.id in pendingFavoriteBookIds
                    },
                    onClear = { selectedBookIds = emptyList() },
                    onSetCompleted = { completed ->
                        onAction(
                            CatalogAction.SetCompleted(
                                bookIds = selectionBarBooks.map(CatalogBook::id),
                                completed = completed,
                            ),
                        )
                    },
                    onSetFavorite = { favorite ->
                        onAction(
                            CatalogAction.SetFavorite(
                                bookIds = selectionBarBooks.map(CatalogBook::id),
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
                )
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
                style = MaterialTheme.typography.titleLarge.copy(
                    fontWeight = FontWeight.SemiBold,
                ),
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
                    Text(actionLabel, color = KoyomiColors.Surface)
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
