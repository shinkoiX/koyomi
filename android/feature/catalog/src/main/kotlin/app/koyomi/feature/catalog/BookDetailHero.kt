package app.koyomi.feature.catalog

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.HeartBroken
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Speed
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiTextStyles
import app.koyomi.core.designsystem.koyomiShadow

@Composable
internal fun BookDetailHero(
    book: CatalogBook,
    chapterCount: Int,
    isChapterLoading: Boolean,
    isWide: Boolean,
    isCompletedPending: Boolean,
    isFavoritePending: Boolean,
    onToggleCompleted: () -> Unit,
    onToggleFavorite: () -> Unit,
    onStartReading: () -> Unit,
) {
    if (isWide) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(48.dp),
            verticalAlignment = Alignment.Top,
        ) {
            DetailCover(
                book,
                onToggleCompleted,
                isCompletedPending = isCompletedPending,
                width = 224.dp,
            )
            DetailSummary(
                book = book,
                chapterCount = chapterCount,
                isChapterLoading = isChapterLoading,
                isWide = true,
                isFavoritePending = isFavoritePending,
                onToggleFavorite = onToggleFavorite,
                onStartReading = onStartReading,
                modifier = Modifier.weight(1f),
            )
        }
    } else {
        Column(horizontalAlignment = Alignment.Start) {
            DetailCover(
                book,
                onToggleCompleted,
                isCompletedPending = isCompletedPending,
                width = 160.dp,
            )
            Spacer(Modifier.height(32.dp))
            DetailSummary(
                book = book,
                chapterCount = chapterCount,
                isChapterLoading = isChapterLoading,
                isWide = false,
                isFavoritePending = isFavoritePending,
                onToggleFavorite = onToggleFavorite,
                onStartReading = onStartReading,
            )
        }
    }
}

@Composable
private fun DetailCover(
    book: CatalogBook,
    onToggleCompleted: () -> Unit,
    isCompletedPending: Boolean,
    width: androidx.compose.ui.unit.Dp,
) {
    Box {
        KoyomiBookCover(
            title = book.title,
            palette = book.coverPalette,
            coverUrl = book.coverUrl,
            modifier = Modifier
                .width(width)
                .aspectRatio(2f / 3f)
                .koyomiShadow(8.dp, RoundedCornerShape(KoyomiRadii.Cover)),
        )
        KoyomiCompletionBadge(
            isCompleted = book.isCompleted,
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(12.dp),
            onClick = if (isCompletedPending ||
                (book.type == CatalogBookType.Manga && book.isCompleted)
            ) {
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
    chapterCount: Int,
    isChapterLoading: Boolean,
    isWide: Boolean,
    isFavoritePending: Boolean,
    onToggleFavorite: () -> Unit,
    onStartReading: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        Text(
            text = book.title,
            color = KoyomiColors.FgPrimary,
            style = if (isWide) {
                KoyomiTextStyles.DetailTitleWide
            } else {
                KoyomiTextStyles.DetailTitle
            },
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = book.author,
            color = KoyomiColors.Accent,
            style = KoyomiTextStyles.TextLg.copy(fontWeight = FontWeight.Medium),
        )
        Spacer(Modifier.height(24.dp))
        DetailMetadata(
            book = book,
            chapterCount = chapterCount,
            isChapterLoading = isChapterLoading,
        )
        Spacer(Modifier.height(24.dp))
        BookDescription(book.id, book.description)
        Spacer(Modifier.height(32.dp))
        val actionWidth = if (isWide) Modifier.width(224.dp) else Modifier.fillMaxWidth()
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Button(
                onClick = onStartReading,
                modifier = actionWidth,
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(
                    containerColor = KoyomiColors.FgPrimary,
                    contentColor = KoyomiColors.Surface,
                ),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            ) {
                Text(
                    text = if (book.hasReadingProgress) {
                        stringResource(R.string.catalog_continue_reading)
                    } else {
                        stringResource(R.string.catalog_start_reading)
                    },
                    color = KoyomiColors.Surface,
                    fontWeight = FontWeight.SemiBold,
                )
            }
            OutlinedButton(
                onClick = onToggleFavorite,
                modifier = actionWidth,
                enabled = !isFavoritePending,
                shape = CircleShape,
                border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
                colors = ButtonDefaults.outlinedButtonColors(
                    contentColor = KoyomiColors.FgPrimary,
                ),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
            ) {
                Icon(
                    imageVector = if (book.isFavorite) {
                        Icons.Outlined.HeartBroken
                    } else {
                        Icons.Outlined.FavoriteBorder
                    },
                    contentDescription = null,
                    modifier = Modifier.size(KoyomiSizes.IconSmall),
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = if (book.isFavorite) {
                        stringResource(R.string.catalog_remove_from_favorite)
                    } else {
                        stringResource(R.string.catalog_add_to_favorite)
                    },
                    fontWeight = FontWeight.SemiBold,
                )
            }
        }
    }
}

@Composable
private fun DetailMetadata(
    book: CatalogBook,
    chapterCount: Int,
    isChapterLoading: Boolean,
) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        MetadataItem(
            icon = Icons.Outlined.Speed,
            text = stringResource(
                R.string.catalog_reading_progress,
                book.progress?.takeIf { it > 0 }?.let { "$it%" }
                    ?: stringResource(R.string.catalog_not_started),
            ),
        )
        MetadataItem(
            icon = Icons.Outlined.History,
            text = stringResource(
                R.string.catalog_last_read,
                book.lastRead.ifBlank { stringResource(R.string.catalog_never_read) },
            ),
        )
        MetadataItem(
            icon = Icons.AutoMirrored.Outlined.MenuBook,
            text = if (isChapterLoading) {
                stringResource(
                    if (book.type == CatalogBookType.Manga) {
                        R.string.catalog_loading_volumes
                    } else {
                        R.string.catalog_loading_chapters
                    },
                )
            } else {
                pluralStringResource(
                    if (book.type == CatalogBookType.Manga) {
                        R.plurals.catalog_volume_count
                    } else {
                        R.plurals.catalog_chapter_count
                    },
                    chapterCount,
                    chapterCount,
                )
            },
        )
    }
}

@Composable
private fun MetadataItem(icon: ImageVector, text: String) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            modifier = Modifier.size(KoyomiSizes.IconSmall),
            tint = KoyomiColors.FgSecondary,
        )
        Text(
            text = text,
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.Medium,
        )
    }
}

@Composable
private fun BookDescription(bookId: String, description: String) {
    var isExpanded by rememberSaveable(bookId) { mutableStateOf(false) }
    var isFoldable by rememberSaveable(bookId) { mutableStateOf(false) }

    Column(modifier = Modifier.widthIn(max = 672.dp)) {
        Text(
            text = description,
            color = KoyomiColors.FgSecondary,
            fontSize = 16.sp,
            lineHeight = 26.sp,
            maxLines = if (isExpanded) Int.MAX_VALUE else 4,
            overflow = TextOverflow.Ellipsis,
            onTextLayout = { result ->
                if (!isExpanded) isFoldable = result.hasVisualOverflow
            },
        )
        if (isFoldable) {
            Text(
                text = stringResource(
                    if (isExpanded) R.string.catalog_show_less else R.string.catalog_show_more,
                ),
                modifier = Modifier
                    .padding(top = 8.dp)
                    .clickable { isExpanded = !isExpanded },
                color = KoyomiColors.Accent,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }
    }

    LaunchedEffect(description) {
        isExpanded = false
        isFoldable = false
    }
}
