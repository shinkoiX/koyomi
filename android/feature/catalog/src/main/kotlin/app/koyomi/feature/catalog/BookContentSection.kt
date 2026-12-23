package app.koyomi.feature.catalog

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.outlined.List
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.KeyboardArrowDown
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiTextStyles
import app.koyomi.core.designsystem.KoyomiSizes

internal enum class BookContentView { Covers, List }

@Composable
internal fun BookContentSection(
    chapters: List<CatalogChapter>,
    entries: List<CatalogEntry>?,
    isManga: Boolean,
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onSelectChapter: (String) -> Unit,
    onSelectEntry: (CatalogEntry) -> Unit,
) {
    Column {
        when {
            error != null -> {
                ContentStateText(error)
                OutlinedButton(onClick = onRetry) { Text(stringResource(R.string.catalog_retry)) }
            }
            isLoading -> ContentStateText(
                stringResource(if (isManga) R.string.catalog_loading_volumes else R.string.catalog_loading_chapters),
            )
            else -> {
                HorizontalDivider(color = KoyomiColors.BorderSubtle)
                Text(
                    text = stringResource(R.string.catalog_chapters),
                    modifier = Modifier.padding(top = 20.dp, bottom = 12.dp),
                    color = KoyomiColors.FgPrimary,
                    style = KoyomiTextStyles.TextLg.copy(fontWeight = FontWeight.Bold),
                )
                if (entries != null) {
                    entries.forEachIndexed { number, entry ->
                        if (number > 0) HorizontalDivider(color = KoyomiColors.BorderSubtle)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onSelectEntry(entry) }
                                .heightIn(min = 48.dp)
                                .padding(vertical = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = entry.title,
                                modifier = Modifier.weight(1f),
                                color = KoyomiColors.FgPrimary,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Medium,
                            )
                            if (isManga) Text(
                                text = stringResource(R.string.catalog_source_page, entry.index + 1),
                                color = KoyomiColors.FgSecondary,
                                fontSize = 12.sp,
                            )
                        }
                    }
                } else {
                    ChapterDirectoryList(chapters, onSelectChapter)
                }
            }
        }
    }
}

@Composable
private fun ContentStateText(text: String) {
    Text(
        text = text,
        color = KoyomiColors.FgSecondary,
        fontSize = 14.sp,
    )
}

@Composable
internal fun BookContentViewToggle(
    value: BookContentView,
    onChange: (BookContentView) -> Unit,
) {
    Row(
        modifier = Modifier
            .background(KoyomiColors.SurfaceMuted, CircleShape)
            .border(1.dp, KoyomiColors.BorderSubtle, CircleShape)
            .padding(4.dp),
    ) {
        ContentViewOption(
            selected = value == BookContentView.Covers,
            label = stringResource(R.string.catalog_cover_view),
            onClick = { onChange(BookContentView.Covers) },
        ) {
            Icon(Icons.Outlined.GridView, contentDescription = null, modifier = Modifier.size(16.dp))
        }
        ContentViewOption(
            selected = value == BookContentView.List,
            label = stringResource(R.string.catalog_list_view),
            onClick = { onChange(BookContentView.List) },
        ) {
            Icon(
                Icons.AutoMirrored.Outlined.List,
                contentDescription = null,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

@Composable
private fun ContentViewOption(
    selected: Boolean,
    label: String,
    onClick: () -> Unit,
    icon: @Composable () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(40.dp)
            .clip(CircleShape)
            .then(if (selected) Modifier.background(KoyomiColors.Surface) else Modifier)
            .selectable(selected = selected, role = Role.RadioButton, onClick = onClick)
            .semantics { contentDescription = label },
        contentAlignment = Alignment.Center,
    ) {
        CompositionLocalProvider(
            androidx.compose.material3.LocalContentColor provides if (selected) {
                KoyomiColors.Accent
            } else {
                KoyomiColors.FgTertiary
            },
            content = icon,
        )
    }
}

@Composable
private fun ChapterDirectoryList(
    chapters: List<CatalogChapter>,
    onSelectChapter: (String) -> Unit,
) {
    val expandedGroups = remember {
        mutableStateMapOf<String, Boolean>()
    }
    BoxWithConstraints {
        val columns = if (maxWidth >= 768.dp) 2 else 1
        val gap = 24.dp
        val itemWidth = (maxWidth - gap * (columns - 1)) / columns
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(gap),
            verticalArrangement = Arrangement.spacedBy(4.dp),
            maxItemsInEachRow = columns,
        ) {
            groupCatalogChapters(chapters).forEach { item ->
                when (item) {
                    is CatalogChapterDirectoryItem.Chapter -> {
                        ChapterRow(
                            chapter = item.chapter,
                            onSelectChapter = onSelectChapter,
                            modifier = Modifier.width(itemWidth),
                        )
                    }
                    is CatalogChapterDirectoryItem.Group -> ChapterGroup(
                        group = item,
                        expanded = expandedGroups[item.id] == true,
                        onToggle = {
                            expandedGroups[item.id] = expandedGroups[item.id] != true
                        },
                        onSelectChapter = onSelectChapter,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        }
    }
}

@Composable
private fun ChapterGroup(
    group: CatalogChapterDirectoryItem.Group,
    expanded: Boolean,
    onToggle: () -> Unit,
    onSelectChapter: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.border(
            width = 1.dp,
            color = KoyomiColors.BorderSubtle,
            shape = RoundedCornerShape(KoyomiRadii.Control),
        ),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClick = onToggle)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = group.title,
                    color = KoyomiColors.FgPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = pluralStringResource(
                        R.plurals.catalog_chapter_count,
                        group.chapters.size,
                        group.chapters.size,
                    ),
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                )
            }
            Icon(
                imageVector = if (expanded) {
                    Icons.Outlined.KeyboardArrowDown
                } else {
                    Icons.AutoMirrored.Outlined.KeyboardArrowRight
                },
                contentDescription = stringResource(
                    if (expanded) R.string.catalog_collapse else R.string.catalog_expand,
                ),
                modifier = Modifier.size(KoyomiSizes.IconSmall),
                tint = KoyomiColors.FgTertiary,
            )
        }
        if (expanded) {
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
            BoxWithConstraints(modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)) {
                val columns = if (maxWidth >= 720.dp) 2 else 1
                val gap = 16.dp
                val itemWidth = (maxWidth - gap * (columns - 1)) / columns
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(gap),
                    maxItemsInEachRow = columns,
                ) {
                    group.chapters.forEach { chapter ->
                        ChapterRow(
                            chapter = chapter,
                            onSelectChapter = onSelectChapter,
                            modifier = Modifier.width(itemWidth),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ChapterRow(
    chapter: CatalogChapter,
    onSelectChapter: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .clickable { onSelectChapter(chapter.id) }
            .padding(horizontal = 16.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = chapter.title,
            modifier = Modifier.weight(1f),
            color = KoyomiColors.FgPrimary,
            fontSize = 16.sp,
            fontWeight = FontWeight.Medium,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        chapter.pageCount?.let { pageCount ->
            Text(
                text = pluralStringResource(
                    R.plurals.catalog_page_count,
                    pageCount,
                    pageCount,
                ),
                color = KoyomiColors.FgSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}
