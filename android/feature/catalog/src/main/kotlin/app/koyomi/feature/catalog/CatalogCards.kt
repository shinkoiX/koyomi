package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiBookCover
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiCompletionBadge
import app.koyomi.core.designsystem.KoyomiCoverPalette
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSpacing

@Composable
internal fun CatalogBookCard(
    book: CatalogBook,
    onOpen: () -> Unit,
    onToggleFavorite: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.clickable(onClick = onOpen),
    ) {
        Box {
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
            Icon(
                imageVector = if (book.isFavorite) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                contentDescription = if (book.isFavorite) "Remove from favorites" else "Add to favorites",
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp)
                    .background(KoyomiColors.Surface.copy(alpha = 0.94f), CircleShape)
                    .clickable(onClick = onToggleFavorite)
                    .padding(8.dp),
                tint = if (book.isFavorite) KoyomiColors.Accent else KoyomiColors.FgSecondary,
            )
        }
        Spacer(Modifier.height(KoyomiSpacing.CardContentGap))
        Text(
            text = book.title,
            color = KoyomiColors.FgPrimary,
            fontWeight = FontWeight.SemiBold,
            maxLines = 2,
            minLines = 2,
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
        book.progress?.let { progress ->
            Spacer(Modifier.height(8.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                LinearProgressIndicator(
                    progress = { progress / 100f },
                    modifier = Modifier
                        .weight(1f)
                        .height(4.dp)
                        .clip(RoundedCornerShape(KoyomiRadii.Pill)),
                    color = KoyomiColors.Accent,
                    trackColor = KoyomiColors.BorderSubtle,
                )
                Text(
                    text = "$progress%",
                    color = KoyomiColors.FgTertiary,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
        }
    }
}

@Composable
internal fun CatalogCollectionCard(
    collection: CatalogCollection,
    onOpen: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.clickable(onClick = onOpen),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        CatalogCoverCollage(
            coverUrls = collection.coverUrls,
            palettes = collection.palettes,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(2f / 3f)
                .shadow(2.dp, RoundedCornerShape(KoyomiRadii.Cover)),
        )
        Spacer(Modifier.height(KoyomiSpacing.CardContentGap))
        Text(
            text = collection.title,
            color = KoyomiColors.FgPrimary,
            fontWeight = FontWeight.SemiBold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
            style = MaterialTheme.typography.bodyLarge,
        )
        Spacer(Modifier.height(3.dp))
        Text(
            text = "${collection.bookCount} books",
            color = KoyomiColors.FgTertiary,
            style = MaterialTheme.typography.labelSmall,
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
            style = MaterialTheme.typography.bodyLarge,
        )
        Spacer(Modifier.height(3.dp))
        Text(
            text = "${shelf.bookCount} books",
            color = KoyomiColors.FgTertiary,
            style = MaterialTheme.typography.labelSmall,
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
