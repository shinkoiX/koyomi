package app.koyomi.feature.reader

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.shared.reader.ReaderContentItem

@Composable
@OptIn(ExperimentalMaterial3Api::class)
fun ReaderContentDrawer(
    title: String,
    items: List<ReaderContentItem>,
    selectedId: String,
    onSelect: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = KoyomiColors.Surface,
    ) {
        Column(modifier = Modifier.navigationBarsPadding()) {
            Text(
                text = title,
                modifier = Modifier.padding(horizontal = 24.dp, vertical = 12.dp),
                style = MaterialTheme.typography.titleLarge,
            )
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
            LazyColumn {
                itemsIndexed(items, key = { _, item -> item.id }) { index, item ->
                    val majorTitle = item.majorTitle
                    if (majorTitle != null &&
                        (index == 0 || items[index - 1].majorTitle != item.majorTitle)
                    ) {
                        Text(
                            text = majorTitle,
                            modifier = Modifier.padding(
                                start = 24.dp,
                                end = 24.dp,
                                top = 18.dp,
                                bottom = 6.dp,
                            ),
                            color = KoyomiColors.FgTertiary,
                            style = MaterialTheme.typography.labelMedium,
                        )
                    }
                    ReaderContentRow(
                        item = item,
                        selected = item.id == selectedId,
                        onClick = {
                            onSelect(item.id)
                            onDismiss()
                        },
                    )
                }
            }
        }
    }
}

@Composable
fun ReaderProgressControl(
    currentIndex: Int,
    count: Int,
    reversed: Boolean,
    onIndexChange: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val safeCount = count.coerceAtLeast(1)
    val layoutDirection = if (reversed) LayoutDirection.Rtl else LayoutDirection.Ltr
    CompositionLocalProvider(LocalLayoutDirection provides layoutDirection) {
        Slider(
            value = currentIndex.coerceIn(0, safeCount - 1).toFloat(),
            onValueChange = { onIndexChange(it.toInt().coerceIn(0, safeCount - 1)) },
            modifier = modifier,
            valueRange = 0f..(safeCount - 1).toFloat(),
            steps = (safeCount - 2).coerceAtLeast(0),
        )
    }
}

@Composable
fun ReaderBoundaryToast(
    message: String,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        color = KoyomiColors.FgPrimary,
        shape = RoundedCornerShape(KoyomiRadii.Pill),
        shadowElevation = 8.dp,
    ) {
        Text(
            text = message,
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 10.dp),
            color = KoyomiColors.Surface,
            style = MaterialTheme.typography.labelMedium,
        )
    }
}

@Composable
private fun ReaderContentRow(
    item: ReaderContentItem,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 24.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = item.title,
                color = if (selected) KoyomiColors.AccentStrong else KoyomiColors.FgPrimary,
                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodyMedium,
            )
            item.pageCount?.let { pageCount ->
                Text(
                    text = stringResource(R.string.reader_page_count, pageCount),
                    color = KoyomiColors.FgTertiary,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
        }
        if (item.isCompleted) {
            Icon(
                Icons.Outlined.CheckCircle,
                contentDescription = null,
                tint = KoyomiColors.Success,
            )
        }
    }
}
