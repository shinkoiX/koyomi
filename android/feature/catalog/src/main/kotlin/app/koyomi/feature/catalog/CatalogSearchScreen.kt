package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiBreakpoints
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiTheme

@Composable
fun CatalogDesktopSearch(
    query: String,
    results: List<CatalogBook>,
    isLoading: Boolean,
    error: String?,
    onQueryChange: (String) -> Unit,
    onClose: () -> Unit,
    onOpenBook: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var isFocused by rememberSaveable { mutableStateOf(false) }
    val canSearch = query.trim().length >= 2

    Box(
        modifier = modifier.width(256.dp),
    ) {
        CatalogSearchField(
            query = query,
            onQueryChange = onQueryChange,
            onFocus = { isFocused = true },
            onClear = {
                isFocused = false
                onClose()
            },
            onSubmit = { results.firstOrNull()?.let { onOpenBook(it.id) } },
            compact = true,
            modifier = Modifier.fillMaxWidth(),
        )
        DropdownMenu(
            expanded = isFocused && canSearch,
            onDismissRequest = {
                isFocused = false
                onClose()
            },
            modifier = Modifier
                .width(384.dp)
                .background(KoyomiColors.Surface),
            offset = DpOffset(x = (-128).dp, y = 8.dp),
            shape = RoundedCornerShape(16.dp),
        ) {
            CatalogSearchResults(
                results = results,
                isLoading = isLoading,
                error = error,
                variant = SearchResultVariant.Desktop,
                onOpenBook = onOpenBook,
                modifier = Modifier
                    .width(384.dp)
                    .heightIn(max = 384.dp)
                    .verticalScroll(rememberScrollState())
                    .padding(vertical = 8.dp),
            )
        }
    }
}

@Composable
fun CatalogMobileSearchOverlay(
    query: String,
    results: List<CatalogBook>,
    isLoading: Boolean,
    error: String?,
    onQueryChange: (String) -> Unit,
    onClose: () -> Unit,
    onOpenBook: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(
        modifier = modifier.fillMaxSize(),
    ) {
        if (maxWidth >= KoyomiBreakpoints.Medium) {
            return@BoxWithConstraints
        }
        val focusRequester = remember { FocusRequester() }

        Surface(
            modifier = Modifier.fillMaxSize(),
            color = KoyomiColors.Surface,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding(),
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    CatalogSearchField(
                        query = query,
                        onQueryChange = onQueryChange,
                        onFocus = {},
                        onClear = { onQueryChange("") },
                        onSubmit = { results.firstOrNull()?.let { onOpenBook(it.id) } },
                        compact = false,
                        modifier = Modifier
                            .weight(1f)
                            .focusRequester(focusRequester),
                    )
                    IconButton(
                        onClick = onClose,
                        modifier = Modifier.size(44.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Close,
                            contentDescription = stringResource(R.string.catalog_close),
                            tint = KoyomiColors.FgSecondary,
                        )
                    }
                }
                HorizontalDivider(color = KoyomiColors.BorderSubtle)

                if (query.trim().length >= 2) {
                    CatalogSearchResults(
                        results = results,
                        isLoading = isLoading,
                        error = error,
                        variant = SearchResultVariant.Mobile,
                        onOpenBook = onOpenBook,
                        modifier = Modifier
                            .fillMaxSize()
                            .navigationBarsPadding()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                    )
                }
            }
        }

        LaunchedEffect(Unit) {
            focusRequester.requestFocus()
        }
    }
}

@Composable
private fun CatalogSearchField(
    query: String,
    onQueryChange: (String) -> Unit,
    onFocus: () -> Unit,
    onClear: () -> Unit,
    onSubmit: () -> Unit,
    compact: Boolean,
    modifier: Modifier = Modifier,
) {
    var isFocused by rememberSaveable { mutableStateOf(false) }
    val textStyle = if (compact) {
        MaterialTheme.typography.bodyMedium
    } else {
        MaterialTheme.typography.bodyLarge
    }

    BasicTextField(
        value = query,
        onValueChange = onQueryChange,
        modifier = modifier
            .height(if (compact) 42.dp else 48.dp)
            .background(KoyomiColors.SurfaceMuted, RoundedCornerShape(KoyomiRadii.Pill))
            .border(
                width = 1.dp,
                color = if (isFocused) KoyomiColors.Accent else KoyomiColors.SurfaceMuted,
                shape = RoundedCornerShape(KoyomiRadii.Pill),
            )
            .onFocusChanged { focusState ->
                isFocused = focusState.isFocused
                if (focusState.isFocused) {
                    onFocus()
                }
            },
        textStyle = textStyle.copy(color = KoyomiColors.FgPrimary),
        singleLine = true,
        cursorBrush = SolidColor(KoyomiColors.Accent),
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        keyboardActions = KeyboardActions(onSearch = { onSubmit() }),
        decorationBox = { innerTextField ->
            Row(
                modifier = Modifier.padding(start = 16.dp, end = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = null,
                    modifier = Modifier.size(if (compact) 16.dp else 20.dp),
                    tint = KoyomiColors.FgTertiary,
                )
                Spacer(Modifier.width(12.dp))
                Box(
                    modifier = Modifier.weight(1f),
                ) {
                    if (query.isEmpty()) {
                        Text(
                            text = stringResource(R.string.catalog_search_novels),
                            color = KoyomiColors.FgTertiary,
                            style = textStyle,
                        )
                    }
                    innerTextField()
                }
                if (query.isNotEmpty()) {
                    IconButton(
                        onClick = onClear,
                        modifier = Modifier.size(32.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Close,
                            contentDescription = stringResource(R.string.catalog_clear_search),
                            modifier = Modifier.size(16.dp),
                            tint = KoyomiColors.FgTertiary,
                        )
                    }
                }
            }
        },
    )
}

@Composable
private fun CatalogSearchResults(
    results: List<CatalogBook>,
    isLoading: Boolean,
    error: String?,
    variant: SearchResultVariant,
    onOpenBook: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    when {
        isLoading -> SearchMessage(stringResource(R.string.catalog_searching), modifier)
        error != null -> SearchMessage(error, modifier, isError = true)
        results.isEmpty() -> SearchMessage(
            stringResource(R.string.catalog_no_books_found),
            modifier,
        )
        variant == SearchResultVariant.Mobile -> LazyColumn(
            modifier = modifier,
            contentPadding = PaddingValues(bottom = 16.dp),
        ) {
            items(results, key = CatalogBook::id) { book ->
                CatalogSearchResultRow(
                    book = book,
                    variant = variant,
                    onClick = { onOpenBook(book.id) },
                )
            }
        }
        else -> Column(modifier = modifier) {
            results.forEach { book ->
                CatalogSearchResultRow(
                    book = book,
                    variant = variant,
                    onClick = { onOpenBook(book.id) },
                )
            }
        }
    }
}

@Composable
private fun SearchMessage(
    text: String,
    modifier: Modifier,
    isError: Boolean = false,
) {
    Text(
        text = text,
        modifier = modifier.padding(horizontal = 16.dp, vertical = 20.dp),
        color = if (isError) KoyomiColors.Danger else KoyomiColors.FgSecondary,
        style = MaterialTheme.typography.bodyMedium,
    )
}

@Composable
private fun CatalogSearchResultRow(
    book: CatalogBook,
    variant: SearchResultVariant,
    onClick: () -> Unit,
) {
    val isDesktop = variant == SearchResultVariant.Desktop
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(
                horizontal = if (isDesktop) 12.dp else 8.dp,
                vertical = if (isDesktop) 10.dp else 12.dp,
            ),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        KoyomiBookCover(
            title = book.title,
            palette = book.coverPalette,
            coverUrl = book.listCoverUrl,
            modifier = Modifier.size(
                width = if (isDesktop) 40.dp else 56.dp,
                height = if (isDesktop) 56.dp else 80.dp,
            ),
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = book.title,
                color = KoyomiColors.FgPrimary,
                maxLines = if (isDesktop) 1 else 2,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.titleSmall,
            )
            Spacer(Modifier.height(if (isDesktop) 2.dp else 4.dp))
            Text(
                text = book.author,
                color = KoyomiColors.FgSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.labelMedium,
            )
        }
    }
}

private enum class SearchResultVariant {
    Desktop,
    Mobile,
}

@Preview(name = "Mobile Search", widthDp = 393, heightDp = 873, showBackground = true)
@Composable
private fun MobileSearchPreview() {
    KoyomiTheme {
        CatalogMobileSearchOverlay(
            query = "moon",
            results = CatalogFixtures.populated.books.take(3),
            isLoading = false,
            error = null,
            onQueryChange = {},
            onClose = {},
            onOpenBook = {},
        )
    }
}

@Preview(name = "Desktop Search", widthDp = 420, heightDp = 500, showBackground = true)
@Composable
private fun DesktopSearchPreview() {
    KoyomiTheme {
        CatalogDesktopSearch(
            query = "moon",
            results = CatalogFixtures.populated.books.take(3),
            isLoading = false,
            error = null,
            onQueryChange = {},
            onClose = {},
            onOpenBook = {},
        )
    }
}
