package app.koyomi.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.gestures.snapping.rememberSnapFlingBehavior
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiBookActionMenu
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiCoverPalette
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSpacing

@Composable
internal fun BookshelfSection(
    shelves: List<HomeShelf>,
    onAction: (HomeAction) -> Unit,
) {
    Column {
        SectionHeader(
            title = "Bookshelf Collections",
            actionLabel = "View All",
            onAction = { onAction(HomeAction.ViewAllShelves) },
        )
        Spacer(Modifier.height(24.dp))
        if (shelves.isEmpty()) {
            EmptyShelfCard()
        } else {
            BoxWithConstraints {
                val listState = rememberLazyListState()
                LazyRow(
                    state = listState,
                    contentPadding = PaddingValues(bottom = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
                    flingBehavior = rememberSnapFlingBehavior(listState),
                ) {
                    items(shelves, key = HomeShelf::id) { shelf ->
                        ShelfCard(
                            shelf = shelf,
                            width = homeShelfCardWidth(maxWidth),
                            onClick = { onAction(HomeAction.OpenShelf(shelf.id)) },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun EmptyShelfCard() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .dashedBorder()
            .padding(horizontal = 24.dp, vertical = 32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "You don't have any shelves yet.",
            color = KoyomiColors.FgPrimary,
            fontWeight = FontWeight.SemiBold,
            style = MaterialTheme.typography.bodyLarge,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = "Create a shelf in Koyomi Web, then synchronize this reader.",
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.bodyMedium,
        )
    }
}

@Composable
private fun ShelfCard(
    shelf: HomeShelf,
    width: Dp,
    onClick: () -> Unit,
) {
    Column(
        modifier = Modifier
            .width(width)
            .clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        ShelfCoverCollage(
            covers = shelf.covers,
            coverUrls = shelf.coverUrls,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f)
                .shadow(2.dp, RoundedCornerShape(KoyomiRadii.Cover)),
        )
        Spacer(Modifier.height(KoyomiSpacing.CardContentGap))
        Text(
            text = shelf.name,
            color = KoyomiColors.FgPrimary,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            style = MaterialTheme.typography.titleSmall,
        )
        Spacer(Modifier.height(4.dp))
        Text(
            text = "${shelf.bookCount} books",
            color = KoyomiColors.FgTertiary,
            style = MaterialTheme.typography.labelSmall,
        )
    }
}

@Composable
private fun ShelfCoverCollage(
    covers: List<KoyomiCoverPalette>,
    coverUrls: List<String>,
    modifier: Modifier = Modifier,
) {
    val displayCovers = List(4) { index ->
        covers.getOrElse(index) { KoyomiCoverPalette.Slate }
    }

    Column(
        modifier = modifier
            .clip(RoundedCornerShape(KoyomiRadii.Cover))
            .background(KoyomiColors.SurfaceMuted)
            .border(
                width = 1.dp,
                color = KoyomiColors.BorderSubtle,
                shape = RoundedCornerShape(KoyomiRadii.Cover),
            )
            .padding(2.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        repeat(2) { row ->
            Row(
                modifier = Modifier.weight(1f),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                repeat(2) { column ->
                    KoyomiBookCover(
                        title = "",
                        palette = displayCovers[row * 2 + column],
                        coverUrl = coverUrls.getOrElse(row * 2 + column) { "" },
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                        showTitle = false,
                    )
                }
            }
        }
    }
}

@Composable
internal fun ReadingSection(
    books: List<HomeReadingBook>,
    onAction: (HomeAction) -> Unit,
    pendingCompletedBookIds: Set<String>,
    pendingFavoriteBookIds: Set<String>,
) {
    Column {
        SectionHeader(title = "Currently Reading")
        Spacer(Modifier.height(24.dp))
        BoxWithConstraints {
            val listState = rememberLazyListState()
            LazyRow(
                state = listState,
                contentPadding = PaddingValues(bottom = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.CatalogGrid),
                flingBehavior = rememberSnapFlingBehavior(listState),
            ) {
                items(books, key = HomeReadingBook::id) { book ->
                    ReadingBookCard(
                        book = book,
                        width = homeReadingCardWidth(maxWidth),
                        onOpen = { onAction(HomeAction.OpenBook(book.id)) },
                        onContinue = { onAction(HomeAction.ContinueReading(book.id)) },
                        onToggleCompleted = { onAction(HomeAction.ToggleCompleted(book.id)) },
                        onToggleFavorite = { onAction(HomeAction.ToggleFavorite(book.id)) },
                        isCompletedPending = book.id in pendingCompletedBookIds,
                        isFavoritePending = book.id in pendingFavoriteBookIds,
                    )
                }
            }
        }
    }
}

@Composable
@OptIn(ExperimentalFoundationApi::class)
private fun ReadingBookCard(
    book: HomeReadingBook,
    width: Dp,
    onOpen: () -> Unit,
    onContinue: () -> Unit,
    onToggleCompleted: () -> Unit,
    onToggleFavorite: () -> Unit,
    isCompletedPending: Boolean,
    isFavoritePending: Boolean,
) {
    var menuOpenRequest by remember { mutableIntStateOf(0) }
    Column(
        modifier = Modifier.width(width),
    ) {
        KoyomiBookCover(
            title = book.title,
            palette = book.coverPalette,
            coverUrl = book.coverUrl,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f)
                .combinedClickable(
                    onClick = onContinue,
                    onLongClick = { menuOpenRequest += 1 },
                    onLongClickLabel = "Open actions for ${book.title}",
                )
                .shadow(2.dp, RoundedCornerShape(KoyomiRadii.Cover)),
        ) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color.Transparent, KoyomiColors.Overlay.copy(alpha = 0.70f)),
                        ),
                    )
                    .padding(start = 12.dp, top = 32.dp, end = 48.dp, bottom = 12.dp),
            ) {
                Column {
                    Text(
                        text = book.chapter,
                        color = KoyomiColors.Surface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Spacer(Modifier.height(7.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        LinearProgressIndicator(
                            progress = { book.progress / 100f },
                            modifier = Modifier
                                .weight(1f)
                                .height(4.dp)
                                .clip(RoundedCornerShape(KoyomiRadii.Pill)),
                            color = KoyomiColors.Accent,
                            trackColor = KoyomiColors.Surface.copy(alpha = 0.35f),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "${book.progress}%",
                            color = KoyomiColors.Surface,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }
            if (book.isCompleted) {
                KoyomiCompletionBadge(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(12.dp),
                )
            }
            KoyomiBookActionMenu(
                title = book.title,
                isCompleted = book.isCompleted,
                isFavorite = book.isFavorite,
                isCompletedPending = isCompletedPending,
                isFavoritePending = isFavoritePending,
                onOpen = onOpen,
                onToggleCompleted = onToggleCompleted,
                onToggleFavorite = onToggleFavorite,
                openRequest = menuOpenRequest,
                modifier = Modifier.align(Alignment.BottomEnd),
            )
        }
        Column(
            modifier = Modifier
                .clickable(onClick = onOpen)
                .padding(top = KoyomiSpacing.CardContentGap, start = 4.dp, end = 4.dp),
        ) {
            Text(
                text = book.title,
                color = KoyomiColors.FgPrimary,
                fontWeight = FontWeight.SemiBold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodyMedium,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = "Last Read ${book.lastRead}",
                color = KoyomiColors.FgTertiary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                fontSize = 11.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
internal fun RecentlyAddedSection(
    books: List<HomeRecentBook>,
    onAction: (HomeAction) -> Unit,
) {
    Column {
        SectionHeader(title = "Recently Added")
        Spacer(Modifier.height(8.dp))
        books.forEach { book ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(KoyomiRadii.Control))
                    .clickable { onAction(HomeAction.OpenBook(book.id)) }
                    .padding(vertical = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                KoyomiBookCover(
                    title = book.title,
                    palette = book.coverPalette,
                    coverUrl = book.coverUrl,
                    modifier = Modifier
                        .size(width = 48.dp, height = 72.dp)
                        .shadow(1.dp, RoundedCornerShape(4.dp)),
                    cornerRadius = 4.dp,
                )
                Spacer(Modifier.width(16.dp))
                Column(
                    modifier = Modifier.weight(1f),
                ) {
                    Text(
                        text = book.title,
                        color = KoyomiColors.FgPrimary,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.bodyLarge,
                    )
                    Spacer(Modifier.height(3.dp))
                    Text(
                        text = book.author,
                        color = KoyomiColors.FgSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
                Spacer(Modifier.width(12.dp))
                Surface(
                    color = KoyomiColors.SurfaceMuted,
                    shape = RoundedCornerShape(7.dp),
                ) {
                    Text(
                        text = book.added,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        color = KoyomiColors.FgTertiary,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
            HorizontalDivider(
                color = KoyomiColors.BorderSubtle,
                thickness = 1.dp,
            )
        }
    }
}

private fun Modifier.dashedBorder(): Modifier = drawBehind {
    drawRoundRect(
        color = KoyomiColors.BorderStrong,
        cornerRadius = androidx.compose.ui.geometry.CornerRadius(
            KoyomiRadii.Panel.toPx(),
            KoyomiRadii.Panel.toPx(),
        ),
        style = Stroke(
            width = 1.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(
                intervals = floatArrayOf(8.dp.toPx(), 6.dp.toPx()),
            ),
        ),
    )
}

@Composable
private fun SectionHeader(
    title: String,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            color = KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.titleSmall,
        )
        Spacer(Modifier.weight(1f))
        if (actionLabel != null && onAction != null) {
            Row(
                modifier = Modifier.clickable(onClick = onAction),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = actionLabel,
                    color = KoyomiColors.Accent,
                    style = MaterialTheme.typography.labelMedium,
                )
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                    contentDescription = null,
                    modifier = Modifier.size(18.dp),
                    tint = KoyomiColors.Accent,
                )
            }
        }
    }
}
