package app.koyomi.feature.catalog

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme

@Composable
fun BookDetailScreen(
    book: CatalogBook,
    chapters: List<CatalogChapter>,
    isContentLoading: Boolean,
    isContentMutationPending: Boolean,
    contentError: String?,
    navigation: KoyomiAppNavigation,
    onBack: () -> Unit,
    onRetryContent: () -> Unit,
    onSelectContent: (String) -> Unit,
    onSetContentCompleted: (String, Boolean, Boolean) -> Unit,
    onToggleCompleted: () -> Unit,
    onToggleFavorite: () -> Unit,
    isCompletedPending: Boolean,
    isFavoritePending: Boolean,
    onStartReading: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val menuBackdrop = rememberVolumeMenuBackdrop(book.type)
    KoyomiAppShell(
        navigation = navigation,
        modifier = modifier.captureVolumeMenuBackdrop(menuBackdrop),
    ) { isWide ->
        LazyColumn(
            modifier = Modifier
                .widthIn(max = KoyomiSizes.PageMaxWidth)
                .fillMaxSize(),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = KoyomiSpacing.PageVertical,
                end = KoyomiSpacing.PageHorizontal,
                bottom = KoyomiSpacing.PageVertical,
            ),
            verticalArrangement = Arrangement.spacedBy(40.dp),
        ) {
            item(key = "back") {
                DetailBackButton(onClick = onBack)
            }
            item(key = "hero") {
                BookDetailHero(
                    book = book,
                    chapterCount = chapters.size,
                    isChapterLoading = isContentLoading,
                    isWide = isWide,
                    isCompletedPending = isCompletedPending,
                    isFavoritePending = isFavoritePending,
                    onToggleCompleted = onToggleCompleted,
                    onToggleFavorite = onToggleFavorite,
                    onStartReading = onStartReading,
                )
            }
            item(key = "content") {
                CompositionLocalProvider(LocalVolumeMenuBackdrop provides menuBackdrop) {
                    BookContentSection(
                        bookId = book.id,
                        bookType = book.type,
                        chapters = chapters,
                        isLoading = isContentLoading,
                        isMutationPending = isContentMutationPending,
                        error = contentError,
                        onRetry = onRetryContent,
                        onSelectChapter = onSelectContent,
                        onSetVolumeCompleted = onSetContentCompleted,
                    )
                }
            }
        }
    }
}

@Composable
private fun DetailBackButton(onClick: () -> Unit) {
    Row(
        modifier = Modifier.clickable(onClick = onClick),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
            contentDescription = null,
            modifier = Modifier.size(KoyomiSizes.IconSmall),
            tint = KoyomiColors.FgSecondary,
        )
        Text(
            text = stringResource(R.string.catalog_back),
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.labelMedium,
        )
    }
}

@Preview(name = "Book Phone", widthDp = 393, heightDp = 873, showBackground = true)
@Composable
private fun BookPhonePreview() {
    KoyomiTheme {
        BookDetailScreen(
            book = CatalogFixtures.populated.books.first(),
            chapters = previewChapters(),
            isContentLoading = false,
            isContentMutationPending = false,
            contentError = null,
            navigation = previewDetailNavigation(),
            onBack = {},
            onRetryContent = {},
            onSelectContent = {},
            onSetContentCompleted = { _, _, _ -> },
            onToggleCompleted = {},
            onToggleFavorite = {},
            isCompletedPending = false,
            isFavoritePending = false,
            onStartReading = {},
        )
    }
}

@Preview(name = "Book Tablet", widthDp = 1024, heightDp = 800, showBackground = true)
@Composable
private fun BookTabletPreview() {
    KoyomiTheme {
        BookDetailScreen(
            book = CatalogFixtures.populated.books.first(),
            chapters = previewChapters(),
            isContentLoading = false,
            isContentMutationPending = false,
            contentError = null,
            navigation = previewDetailNavigation(),
            onBack = {},
            onRetryContent = {},
            onSelectContent = {},
            onSetContentCompleted = { _, _, _ -> },
            onToggleCompleted = {},
            onToggleFavorite = {},
            isCompletedPending = false,
            isFavoritePending = false,
            onStartReading = {},
        )
    }
}

private fun previewChapters() = listOf(
    CatalogChapter("chapter-1", "Arrival", "Part One", 0, 18, "", false),
    CatalogChapter("chapter-2", "The Hidden Room", "Part One", 1, 24, "", false),
    CatalogChapter("chapter-3", "Paper Bridges", "Part Two", 2, 20, "", false),
)

private fun previewDetailNavigation() = KoyomiAppNavigation(
    selected = null,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)
