package app.koyomi.feature.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiLibraryShell
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.core.designsystem.KoyomiTopLevelDestination

@Composable
fun HomeScreen(
    state: HomeUiState,
    navigation: KoyomiAppNavigation,
    onAction: (HomeAction) -> Unit,
    pendingCompletedBookIds: Set<String> = emptySet(),
    pendingFavoriteBookIds: Set<String> = emptySet(),
    modifier: Modifier = Modifier,
) {
    KoyomiLibraryShell(
        navigation = navigation,
        modifier = modifier,
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = KoyomiSizes.PageMaxWidth)
                .fillMaxWidth(),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = KoyomiSpacing.PageVertical,
                end = KoyomiSpacing.PageHorizontal,
                bottom = KoyomiSpacing.PageVertical,
            ),
            verticalArrangement = Arrangement.spacedBy(80.dp),
        ) {
            item(key = "shelves") {
                BookshelfSection(
                    shelves = state.shelves,
                    onAction = onAction,
                )
            }
            if (state.readingBooks.isNotEmpty()) {
                item(key = "reading") {
                ReadingSection(
                    books = state.readingBooks,
                    onAction = onAction,
                    pendingCompletedBookIds = pendingCompletedBookIds,
                    pendingFavoriteBookIds = pendingFavoriteBookIds,
                )
                }
            }
            item(key = "recent") {
                RecentlyAddedSection(
                    books = state.recentlyAdded,
                    onAction = onAction,
                )
            }
        }
    }
}

private fun previewNavigation() = KoyomiAppNavigation(
    selected = KoyomiTopLevelDestination.Home,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)

@Preview(
    name = "Phone",
    widthDp = 393,
    heightDp = 873,
    showBackground = true,
)
@Composable
private fun HomePhonePreview() {
    KoyomiTheme {
        HomeScreen(
            state = HomeFixtures.populated,
            navigation = previewNavigation(),
            onAction = {},
        )
    }
}

@Preview(
    name = "Tablet",
    widthDp = 1024,
    heightDp = 800,
    showBackground = true,
)
@Composable
private fun HomeTabletPreview() {
    KoyomiTheme {
        HomeScreen(
            state = HomeFixtures.populated,
            navigation = previewNavigation(),
            onAction = {},
        )
    }
}

@Preview(
    name = "Landscape",
    widthDp = 873,
    heightDp = 393,
    showBackground = true,
)
@Composable
private fun HomeLandscapePreview() {
    KoyomiTheme {
        HomeScreen(
            state = HomeFixtures.populated,
            navigation = previewNavigation(),
            onAction = {},
        )
    }
}
