package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing
import app.koyomi.core.designsystem.KoyomiTheme

@Composable
fun BookDetailScreen(
    book: CatalogBook,
    navigation: KoyomiAppNavigation,
    onBack: () -> Unit,
    onToggleCompleted: () -> Unit,
    onToggleFavorite: () -> Unit,
    onStartReading: () -> Unit,
    modifier: Modifier = Modifier,
) {
    KoyomiAppShell(
        navigation = navigation,
        modifier = modifier,
    ) { isWide ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .widthIn(max = KoyomiSizes.PageMaxWidth),
            contentPadding = PaddingValues(
                start = KoyomiSpacing.PageHorizontal,
                top = 32.dp,
                end = KoyomiSpacing.PageHorizontal,
                bottom = 132.dp,
            ),
            verticalArrangement = Arrangement.spacedBy(40.dp),
        ) {
            item(key = "back") {
                Row(
                    modifier = Modifier.clickable(onClick = onBack),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = null,
                        tint = KoyomiColors.FgSecondary,
                    )
                    Text(
                        text = "Back",
                        color = KoyomiColors.FgSecondary,
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
            item(key = "hero") {
                if (isWide) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(48.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        DetailCover(book, onToggleCompleted)
                        DetailSummary(
                            book = book,
                            onToggleFavorite = onToggleFavorite,
                            onStartReading = onStartReading,
                            modifier = Modifier.weight(1f),
                        )
                    }
                } else {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        DetailCover(book, onToggleCompleted)
                        Spacer(Modifier.height(28.dp))
                        DetailSummary(
                            book = book,
                            onToggleFavorite = onToggleFavorite,
                            onStartReading = onStartReading,
                        )
                    }
                }
            }
            item(key = "content") {
                BookContentPreview(book)
            }
        }
    }
}

@Composable
private fun DetailCover(book: CatalogBook, onToggleCompleted: () -> Unit) {
    Box {
        KoyomiBookCover(
            title = book.title,
            palette = book.coverPalette,
            coverUrl = book.coverUrl,
            modifier = Modifier
                .width(196.dp)
                .aspectRatio(2f / 3f)
                .shadow(8.dp, RoundedCornerShape(KoyomiRadii.Cover)),
        )
        KoyomiCompletionBadge(
            isCompleted = book.isCompleted,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(12.dp),
            onClick = if (book.type == CatalogBookType.Manga && book.isCompleted) {
                null
            } else {
                onToggleCompleted
            },
        )
    }
}

@Composable
private fun DetailSummary(
    book: CatalogBook,
    onToggleFavorite: () -> Unit,
    onStartReading: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        Surface(
            color = KoyomiColors.AccentSoft,
            shape = RoundedCornerShape(KoyomiRadii.Pill),
        ) {
            Text(
                text = if (book.type == CatalogBookType.Manga) "Manga" else "EPUB",
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                color = KoyomiColors.AccentStrong,
                style = MaterialTheme.typography.labelSmall,
            )
        }
        Spacer(Modifier.height(16.dp))
        Text(
            text = book.title,
            color = KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.headlineMedium,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = book.author,
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.bodyLarge,
        )
        Spacer(Modifier.height(20.dp))
        Text(
            text = book.description,
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.bodyLarge,
        )
        Spacer(Modifier.height(24.dp))
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Button(onClick = onStartReading) {
                Icon(Icons.AutoMirrored.Outlined.MenuBook, contentDescription = null)
                Spacer(Modifier.width(8.dp))
                Text(if (book.progress == null) "Start reading" else "Continue")
            }
            FilledTonalButton(onClick = onToggleFavorite) {
                Icon(
                    imageVector = if (book.isFavorite) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                    contentDescription = null,
                )
            }
            FilledTonalButton(onClick = {}) {
                Icon(Icons.Outlined.Download, contentDescription = "Keep offline")
            }
        }
    }
}

@Composable
private fun BookContentPreview(book: CatalogBook) {
    Column {
        Text(
            text = if (book.type == CatalogBookType.Manga) "Volumes" else "Contents",
            color = KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.titleLarge,
        )
        Spacer(Modifier.height(16.dp))
        repeat(if (book.type == CatalogBookType.Manga) 4 else 6) { index ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = {})
                    .padding(vertical = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .background(KoyomiColors.SurfaceMuted, RoundedCornerShape(KoyomiRadii.Control))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                ) {
                    Text(
                        text = "${index + 1}",
                        color = KoyomiColors.FgSecondary,
                        fontWeight = FontWeight.SemiBold,
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
                Spacer(Modifier.width(16.dp))
                Text(
                    text = if (book.type == CatalogBookType.Manga) {
                        "Volume ${index + 1}"
                    } else {
                        "Chapter ${index + 1} · ${chapterNames[index]}"
                    },
                    color = KoyomiColors.FgPrimary,
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
        }
    }
}

private val chapterNames = listOf(
    "Arrival",
    "The Hidden Room",
    "Paper Bridges",
    "A Map of Rain",
    "North Window",
    "The Long Way Home",
)

@Preview(name = "Book Phone", widthDp = 393, heightDp = 873, showBackground = true)
@Composable
private fun BookPhonePreview() {
    KoyomiTheme {
        BookDetailScreen(
            book = CatalogFixtures.populated.books.first(),
            navigation = previewDetailNavigation(),
            onBack = {},
            onToggleCompleted = {},
            onToggleFavorite = {},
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
            navigation = previewDetailNavigation(),
            onBack = {},
            onToggleCompleted = {},
            onToggleFavorite = {},
            onStartReading = {},
        )
    }
}

private fun previewDetailNavigation() = KoyomiAppNavigation(
    selected = null,
    onHome = {},
    onLibrary = {},
    onFavorites = {},
    onSearch = {},
    onSettings = {},
    onProfile = {},
)
