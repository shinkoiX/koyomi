package app.koyomi.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiBreakpoints
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme

@Composable
fun HomeScreen(
    state: HomeUiState,
    onAction: (HomeAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .background(KoyomiColors.Surface),
    ) {
        val showDesktopNavigation = maxWidth >= KoyomiBreakpoints.Large
        val wideContent = maxWidth >= KoyomiBreakpoints.Medium

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
        ) {
            HomeHeader(
                showDesktopNavigation = showDesktopNavigation,
                onAction = onAction,
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(KoyomiColors.Surface),
                contentAlignment = Alignment.TopCenter,
            ) {
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = KoyomiSizes.PageMaxWidth),
                    contentPadding = PaddingValues(
                        start = KoyomiSpacing.PageHorizontal,
                        top = KoyomiSpacing.PageVertical,
                        end = KoyomiSpacing.PageHorizontal,
                        bottom = 132.dp,
                    ),
                    verticalArrangement = Arrangement.spacedBy(76.dp),
                ) {
                    item(key = "shelves") {
                        BookshelfSection(
                            shelves = state.shelves,
                            wideLayout = wideContent,
                            onAction = onAction,
                        )
                    }
                    item(key = "reading") {
                        ReadingSection(
                            books = state.readingBooks,
                            wideLayout = wideContent,
                            onAction = onAction,
                        )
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

        if (!showDesktopNavigation) {
            HomeFloatingNavigation(
                onAction = onAction,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = KoyomiSpacing.MobileNavigationBottom),
            )
        }
    }
}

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
            onAction = {},
        )
    }
}
