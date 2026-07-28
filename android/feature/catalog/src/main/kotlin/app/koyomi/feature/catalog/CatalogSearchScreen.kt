package app.koyomi.feature.catalog

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme

@Composable
fun CatalogSearchScreen(
    query: String,
    results: List<CatalogBook>,
    navigation: KoyomiAppNavigation,
    onQueryChange: (String) -> Unit,
    onOpenBook: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    KoyomiAppShell(
        navigation = navigation,
        modifier = modifier,
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = KoyomiSizes.PageMaxWidth),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = KoyomiSpacing.PageVertical,
                end = KoyomiSpacing.PageHorizontal,
                bottom = 132.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            item(key = "title") {
                Column {
                    Text(
                        text = "Search",
                        color = KoyomiColors.FgPrimary,
                        style = MaterialTheme.typography.headlineMedium,
                    )
                    Spacer(Modifier.height(24.dp))
                    OutlinedTextField(
                        value = query,
                        onValueChange = onQueryChange,
                        modifier = Modifier.fillMaxWidth(),
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Outlined.Search,
                                contentDescription = null,
                            )
                        },
                        placeholder = { Text("Title or author") },
                        shape = androidx.compose.foundation.shape.RoundedCornerShape(KoyomiRadii.Control),
                        singleLine = true,
                    )
                    Spacer(Modifier.height(24.dp))
                    Text(
                        text = if (query.isBlank()) "Browse the library" else "${results.size} results",
                        color = KoyomiColors.FgSecondary,
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
            items(results, key = CatalogBook::id) { book ->
                SearchResultRow(
                    book = book,
                    onClick = { onOpenBook(book.id) },
                )
            }
        }
    }
}

@Composable
private fun SearchResultRow(
    book: CatalogBook,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        KoyomiBookCover(
            title = book.title,
            palette = book.coverPalette,
            coverUrl = book.listCoverUrl,
            modifier = Modifier
                .size(width = 56.dp, height = 84.dp)
                .aspectRatio(2f / 3f),
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = book.title,
                color = KoyomiColors.FgPrimary,
                style = MaterialTheme.typography.titleSmall,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = book.author,
                color = KoyomiColors.FgSecondary,
                style = MaterialTheme.typography.bodyMedium,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = book.subtitle,
                color = KoyomiColors.FgTertiary,
                style = MaterialTheme.typography.labelSmall,
            )
        }
    }
}

@Preview(name = "Search Phone", widthDp = 393, heightDp = 873, showBackground = true)
@Composable
private fun SearchPhonePreview() {
    KoyomiTheme {
        CatalogSearchScreen(
            query = "moon",
            results = CatalogFixtures.populated.books.take(3),
            navigation = previewSearchNavigation(),
            onQueryChange = {},
            onOpenBook = {},
        )
    }
}

private fun previewSearchNavigation() = KoyomiAppNavigation(
    selected = null,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)
