package app.koyomi.feature.catalog

import app.koyomi.core.designsystem.volumeLabel
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import app.koyomi.core.designsystem.koyomiButtonColors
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
    resume: Boolean,
    currentPageIndex: Int?,
    volume: CatalogChapter?,
    volumes: List<CatalogChapter>,
    isMutationPending: Boolean,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
) {
    val isMultiVolume = volumes.size > 1
    val canRead = !isMultiVolume || volume != null
    Column(verticalArrangement = Arrangement.spacedBy(18.dp)) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(if (isWide) 32.dp else 16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val cover: @Composable () -> Unit = {
                DetailCover(
                    book = if (!isMultiVolume || volume == null) book else book.copy(
                        coverUrl = volume.coverThumbnailUrl,
                        isCompleted = volume.isCompleted,
                    ),
                    onToggleCompleted = if (!isMultiVolume || volume == null) onToggleCompleted else {
                        { onSetCompleted(volume.id, !volume.isCompleted, false) }
                    },
                    isCompletedPending = if (!isMultiVolume || volume == null) isCompletedPending else isMutationPending,
                    width = if (isWide) 160.dp else 100.dp,
                )
            }
            if (isMultiVolume && volume != null) {
                MangaVolumeItem(
                    volume = volume,
                    volumes = volumes,
                    isMutationPending = isMutationPending,
                    onSelect = onStartReading,
                    onSetCompleted = onSetCompleted,
                    content = cover,
                )
            } else cover()
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (isMultiVolume) (volume?.bookTitle ?: book.title) else book.title,
                    color = KoyomiColors.FgPrimary,
                    style = if (isWide) KoyomiTextStyles.DetailTitleWide else KoyomiTextStyles.TextLg.copy(
                        fontSize = 21.sp, fontWeight = FontWeight.Bold,
                    ),
                )
                (volume?.volume?.subtitle ?: book.volume?.subtitle)?.let {
                    Text(it, color = KoyomiColors.FgSecondary, fontSize = 14.sp)
                }
                Spacer(Modifier.height(6.dp))
                Text(if (isMultiVolume) (volume?.author ?: book.author) else book.author, color = KoyomiColors.Accent, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                Spacer(Modifier.height(14.dp))
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (isChapterLoading) {
                        MetadataItem(
                            Icons.AutoMirrored.Outlined.MenuBook,
                            stringResource(if (book.type == CatalogBookType.Manga) R.string.catalog_loading_volumes else R.string.catalog_loading_chapters),
                        )
                    } else if (volume != null) {
                        val count = volume.pageCount?.let { pluralStringResource(R.plurals.catalog_page_count, it, it) }
                        val label = (volume.volume?.number ?: book.volume?.number)?.let { volumeLabel(it) }
                            ?: volume.title.takeIf { isMultiVolume }
                        val metadata = listOfNotNull(label, count).joinToString(" · ")
                        if (metadata.isNotBlank()) {
                            MetadataItem(Icons.AutoMirrored.Outlined.MenuBook, metadata)
                        }
                    } else if (chapterCount > 0) {
                        val label = book.volume?.number?.let { volumeLabel(it) }
                        val count = pluralStringResource(R.plurals.catalog_chapter_count, chapterCount, chapterCount)
                        MetadataItem(Icons.AutoMirrored.Outlined.MenuBook, listOfNotNull(label, count).joinToString(" · "))
                    }
                    if (resume) {
                        val position = currentPageIndex?.let { stringResource(R.string.catalog_source_page, it + 1) }
                            ?: book.progress?.let { "$it%" }
                        MetadataItem(Icons.Outlined.History, listOfNotNull(position, book.lastRead.takeIf { it.isNotBlank() }).joinToString(" · "))
                    }
                }
            }
        }
        val description = volume?.description ?: book.description
        if (description.isNotBlank()) BookDescription(volume?.id ?: book.id, description)
        Row(
            modifier = Modifier.widthIn(max = 490.dp).fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Button(
                onClick = onStartReading,
                modifier = Modifier.weight(1f).height(48.dp),
                enabled = canRead,
                colors = koyomiButtonColors(),
            ) {
                Text(
                    stringResource(if (resume) R.string.catalog_continue_reading else R.string.catalog_start_reading),
                    fontWeight = FontWeight.SemiBold,
                )
            }
            val favoriteLabel = stringResource(
                if (book.isFavorite) R.string.catalog_remove_from_favorite else R.string.catalog_add_to_favorite,
            )
            OutlinedButton(
                onClick = onToggleFavorite,
                modifier = if (isWide) Modifier.height(48.dp) else Modifier.size(48.dp),
                enabled = !isFavoritePending,
                shape = CircleShape,
                border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
                colors = ButtonDefaults.outlinedButtonColors(contentColor = KoyomiColors.FgPrimary),
                contentPadding = PaddingValues(horizontal = if (isWide) 16.dp else 0.dp),
            ) {
                Icon(
                    imageVector = if (book.isFavorite) Icons.Outlined.HeartBroken else Icons.Outlined.FavoriteBorder,
                    contentDescription = favoriteLabel.takeUnless { isWide },
                    modifier = Modifier.size(KoyomiSizes.IconSmall),
                )
                if (isWide) {
                    Spacer(Modifier.width(8.dp))
                    Text(favoriteLabel, fontWeight = FontWeight.SemiBold)
                }
            }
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
            onClick = if (isCompletedPending) {
                null
            } else {
                onToggleCompleted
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
