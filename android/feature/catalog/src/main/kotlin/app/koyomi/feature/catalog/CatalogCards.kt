package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.FolderOpen
import androidx.compose.material3.Icon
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiCoverPalette
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSpacing

@Composable
@OptIn(ExperimentalFoundationApi::class)
internal fun CatalogBookCard(
    book: CatalogBook,
    onOpen: () -> Unit,
    onToggleFavorite: () -> Unit,
    onToggleCompleted: () -> Unit = {},
    onSelect: () -> Unit = {},
    isFavoritePending: Boolean = false,
    isCompletedPending: Boolean = false,
    isSelected: Boolean = false,
    selectionMode: Boolean = false,
    modifier: Modifier = Modifier,
) {
    var menuOpenRequest by remember { mutableIntStateOf(0) }
    Column(modifier = modifier) {
        Box(
            modifier = Modifier.combinedClickable(
                onClick = if (selectionMode) onSelect else onOpen,
                onLongClick = {
                    if (selectionMode) {
                        onSelect()
                    } else {
                        menuOpenRequest += 1
                    }
                },
                onLongClickLabel = "Open actions for ${book.title}",
            ),
        ) {
            KoyomiBookCover(
                title = book.title,
                palette = book.coverPalette,
                coverUrl = book.listCoverUrl,
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(2f / 3f)
                    .shadow(2.dp, RoundedCornerShape(KoyomiRadii.Cover)),
            )
            if (book.isCompleted) {
                KoyomiCompletionBadge(
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(12.dp),
                )
            }
            CatalogBookActionMenu(
                book = book,
                isCompletedPending = isCompletedPending,
                isFavoritePending = isFavoritePending,
                isSelected = isSelected,
                selectionMode = selectionMode,
                onOpen = onOpen,
                onSelect = onSelect,
                onToggleCompleted = onToggleCompleted,
                onToggleFavorite = onToggleFavorite,
                openRequest = menuOpenRequest,
                modifier = Modifier.align(
                    if (selectionMode) Alignment.TopEnd else Alignment.BottomEnd,
                ),
            )
        }
        Spacer(Modifier.height(KoyomiSpacing.CardContentGap))
        Text(
            text = book.title,
            modifier = Modifier
                .clickable(onClick = if (selectionMode) onSelect else onOpen)
                .padding(horizontal = 4.dp),
            color = KoyomiColors.FgPrimary,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            lineHeight = 18.sp,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
internal fun CatalogCollectionCard(
    collection: CatalogCollection,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(2f / 3f)
            .shadow(2.dp, RoundedCornerShape(KoyomiRadii.Cover))
            .clip(RoundedCornerShape(KoyomiRadii.Cover))
            .clickable(onClick = onOpen),
    ) {
        KoyomiBookCover(
            title = collection.title,
            palette = collection.palettes.firstOrNull() ?: KoyomiCoverPalette.Slate,
            coverUrl = collection.coverUrls.firstOrNull().orEmpty(),
            modifier = Modifier.fillMaxSize(),
            showTitle = false,
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        listOf(
                            Color.Transparent,
                            KoyomiColors.Overlay.copy(alpha = 0.2f),
                            KoyomiColors.Overlay.copy(alpha = 0.75f),
                        ),
                    ),
                ),
        )
        Surface(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(12.dp),
            color = KoyomiColors.Overlay.copy(alpha = 0.6f),
            shape = CircleShape,
        ) {
            Text(
                text = collection.bookCount.toString(),
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                color = KoyomiColors.Surface,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
        Surface(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(12.dp),
            color = KoyomiColors.Overlay.copy(alpha = 0.5f),
            shape = CircleShape,
        ) {
            Icon(
                imageVector = Icons.Outlined.FolderOpen,
                contentDescription = null,
                modifier = Modifier.padding(8.dp),
                tint = KoyomiColors.Surface,
            )
        }
        Text(
            text = collection.title,
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(16.dp),
            color = KoyomiColors.Surface,
            fontSize = 14.sp,
            lineHeight = 18.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
internal fun CatalogShelfCard(
    shelf: CatalogShelf,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.clickable(onClick = onOpen),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        CatalogCoverCollage(
            coverUrls = shelf.coverUrls,
            palettes = shelf.palettes,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f)
                .shadow(2.dp, RoundedCornerShape(KoyomiRadii.Cover)),
        )
        Spacer(Modifier.height(KoyomiSpacing.CardContentGap))
        Text(
            text = shelf.title,
            color = KoyomiColors.FgPrimary,
            fontWeight = FontWeight.SemiBold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            fontSize = 14.sp,
            lineHeight = 18.sp,
        )
        Spacer(Modifier.height(3.dp))
        Text(
            text = "${shelf.bookCount} Books",
            color = KoyomiColors.FgTertiary,
            fontSize = 11.sp,
            fontWeight = FontWeight.Medium,
        )
    }
}

@Composable
private fun CatalogCoverCollage(
    coverUrls: List<String>,
    palettes: List<KoyomiCoverPalette>,
    modifier: Modifier = Modifier,
) {
    val displayPalettes = List(4) { index ->
        palettes.getOrElse(index) { KoyomiCoverPalette.Slate }
    }

    Column(
        modifier = modifier
            .clip(RoundedCornerShape(KoyomiRadii.Cover))
            .background(KoyomiColors.SurfaceMuted)
            .border(1.dp, KoyomiColors.BorderSubtle, RoundedCornerShape(KoyomiRadii.Cover))
            .padding(2.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        repeat(2) { row ->
            Row(
                modifier = Modifier.weight(1f),
                horizontalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                repeat(2) { column ->
                    val coverIndex = row * 2 + column
                    KoyomiBookCover(
                        title = "",
                        palette = displayPalettes[coverIndex],
                        coverUrl = coverUrls.getOrElse(coverIndex) { "" },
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
