package app.koyomi.feature.reader

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.shared.reader.ReaderContentItem
import app.koyomi.shared.reader.ReaderSeriesVolumeItem
import app.koyomi.shared.reader.ReaderTocTab
import app.koyomi.shared.reader.resolveReaderTocSections
import kotlin.math.roundToInt

@Composable
fun ReaderContentDrawer(
    title: String,
    itemPluralLabel: String,
    items: List<ReaderContentItem>,
    selectedId: String,
    onSelect: (String) -> Unit,
    onDismiss: () -> Unit,
    hasToc: Boolean = items.isNotEmpty(),
    volumes: List<ReaderSeriesVolumeItem> = emptyList(),
    onSelectVolume: ((String) -> Unit)? = null,
) {
    val sections = remember(items, hasToc, volumes) {
        resolveReaderTocSections(items, hasToc, volumes)
    }
    var activeTab by remember(sections.defaultTab, sections.hasTabs) {
        mutableStateOf(sections.defaultTab)
    }
    val currentTab = if (sections.hasTabs) activeTab else sections.defaultTab
    val groups = remember(sections.displayItems) { readerContentGroups(sections.displayItems) }
    var expandedGroupIds by remember(sections.displayItems) {
        mutableStateOf<Set<String>>(
            groups
                .filter { group -> group.items.any { it.id == selectedId } }
                .mapTo(mutableSetOf()) { it.id },
        )
    }
    LaunchedEffect(selectedId) {
        groups
            .firstOrNull { group -> group.items.any { it.id == selectedId } }
            ?.let { activeGroup ->
                expandedGroupIds = expandedGroupIds + activeGroup.id
            }
    }

    ReaderAnimatedSideDrawer(
        onDismiss = onDismiss,
    ) { requestDismiss ->
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(
                        start = 20.dp,
                        end = 16.dp,
                        top = if (sections.hasTabs) 4.dp else 14.dp,
                        bottom = if (sections.hasTabs) 0.dp else 14.dp,
                    ),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (sections.hasTabs) {
                    ReaderTocTabSwitcher(
                        selectedTab = currentTab,
                        onSelectTab = { activeTab = it },
                        modifier = Modifier.weight(1f),
                    )
                } else {
                    Text(
                        text = if (currentTab == ReaderTocTab.Volumes) {
                            stringResource(R.string.reader_volumes)
                        } else {
                            title
                        },
                        modifier = Modifier.weight(1f),
                        color = KoyomiColors.FgPrimary,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Bold,
                    )
                }
                val index = sections.displayItems.indexOfFirst { it.id == selectedId }
                if (currentTab == ReaderTocTab.Contents && index >= 0 && sections.displayItems.any { it.majorTitle != null }) {
                    for (step in listOf(-1, 1)) {
                        val adjacent = sections.displayItems.getOrNull(index + step)
                        IconButton(
                            enabled = adjacent != null,
                            onClick = { adjacent?.let { onSelect(it.id) } },
                            modifier = Modifier.size(40.dp),
                        ) {
                            Icon(
                                imageVector = if (step < 0) ReaderIcons.ChevronUp else ReaderIcons.ChevronDown,
                                contentDescription = stringResource(
                                    if (step < 0) R.string.reader_previous_chapter else R.string.reader_next_chapter,
                                ),
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
                IconButton(
                    onClick = requestDismiss,
                    modifier = Modifier.size(36.dp),
                ) {
                    Icon(
                        imageVector = ReaderIcons.Close,
                        contentDescription = stringResource(R.string.reader_close),
                        tint = KoyomiColors.FgTertiary,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
            when {
                currentTab == ReaderTocTab.Volumes -> {
                    ReaderVolumeList(
                        volumes = volumes,
                        onSelectVolume = { id ->
                            val isCurrent = volumes.firstOrNull { it.id == id }?.isActive == true
                            requestDismiss()
                            if (!isCurrent) onSelectVolume?.invoke(id)
                        },
                        modifier = Modifier.weight(1f),
                    )
                }
                sections.displayItems.isEmpty() -> {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(24.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = stringResource(R.string.reader_empty_contents),
                            color = KoyomiColors.FgSecondary,
                            fontSize = 14.sp,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
                else -> {
                    LazyColumn(
                        modifier = Modifier
                            .weight(1f)
                            .navigationBarsPadding(),
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        itemsIndexed(groups, key = { _, group -> group.id }) { _, group ->
                            if (group.title.isEmpty()) {
                                group.items.forEach { item ->
                                    ReaderContentRow(
                                        item = item,
                                        selected = item.id == selectedId,
                                        onClick = {
                                            onSelect(item.id)
                                            requestDismiss()
                                        },
                                    )
                                }
                            } else {
                                val expanded = group.id in expandedGroupIds
                                ReaderContentGroupHeader(
                                    title = group.title,
                                    subtitle = "${group.items.size} $itemPluralLabel",
                                    expanded = expanded,
                                    onClick = {
                                        expandedGroupIds = if (expanded) {
                                            expandedGroupIds - group.id
                                        } else {
                                            expandedGroupIds + group.id
                                        }
                                    },
                                )
                                if (expanded) {
                                    Column(
                                        modifier = Modifier.padding(start = 12.dp, bottom = 4.dp),
                                        verticalArrangement = Arrangement.spacedBy(4.dp),
                                    ) {
                                        group.items.forEach { item ->
                                            ReaderContentRow(
                                                item = item,
                                                selected = item.id == selectedId,
                                                onClick = {
                                                    onSelect(item.id)
                                                    requestDismiss()
                                                },
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ReaderTocTabSwitcher(
    selectedTab: ReaderTocTab,
    onSelectTab: (ReaderTocTab) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        listOf(
            ReaderTocTab.Contents to R.string.reader_contents,
            ReaderTocTab.Volumes to R.string.reader_volumes,
        ).forEach { (tab, labelRes) ->
            val selected = selectedTab == tab
            Column(
                modifier = Modifier
                    .width(IntrinsicSize.Max)
                    .clickable { onSelectTab(tab) },
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = stringResource(labelRes),
                    modifier = Modifier.padding(vertical = 12.dp),
                    color = if (selected) KoyomiColors.FgPrimary else KoyomiColors.FgTertiary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(2.dp)
                        .background(
                            color = if (selected) KoyomiColors.Accent else KoyomiColors.Surface.copy(alpha = 0f),
                            shape = RoundedCornerShape(999.dp),
                        ),
                )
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
    val maxIndex = safeCount - 1
    val fraction = if (maxIndex == 0) {
        0f
    } else {
        currentIndex.coerceIn(0, maxIndex).toFloat() / maxIndex
    }
    val visualFraction = if (reversed) 1f - fraction else fraction

    Canvas(
        modifier = modifier
            .height(18.dp)
            .semantics {
                progressBarRangeInfo = ProgressBarRangeInfo(
                    current = currentIndex.coerceIn(0, maxIndex).toFloat(),
                    range = 0f..maxIndex.toFloat(),
                    steps = (maxIndex - 1).coerceAtLeast(0),
                )
                setProgress { targetValue ->
                    onIndexChange(targetValue.roundToInt().coerceIn(0, maxIndex))
                    true
                }
            }
            .pointerInput(maxIndex, reversed) {
                awaitEachGesture {
                    val down = awaitFirstDown()
                    fun updateIndex(x: Float) {
                        val rawFraction = (x / size.width.toFloat()).coerceIn(0f, 1f)
                        onIndexChange(
                            readerProgressIndexAt(
                                visualFraction = rawFraction,
                                maxIndex = maxIndex,
                                reversed = reversed,
                            ),
                        )
                    }
                    updateIndex(down.position.x)
                    down.consume()
                    while (true) {
                        val change = awaitPointerEvent().changes
                            .firstOrNull { it.id == down.id }
                            ?: break
                        if (!change.pressed) break
                        updateIndex(change.position.x)
                        change.consume()
                    }
                }
            },
    ) {
        val trackHeight = 8.dp.toPx()
        val thumbRadius = 8.dp.toPx()
        val trackTop = (size.height - trackHeight) / 2f
        val thumbCenterX = thumbRadius +
            (size.width - thumbRadius * 2f).coerceAtLeast(0f) * visualFraction
        drawRoundRect(
            color = KoyomiColors.SurfaceMuted,
            topLeft = Offset(0f, trackTop),
            size = androidx.compose.ui.geometry.Size(size.width, trackHeight),
            cornerRadius = CornerRadius(trackHeight / 2f),
        )
        val activeLeft = if (reversed) thumbCenterX else 0f
        val activeWidth = if (reversed) size.width - thumbCenterX else thumbCenterX
        drawRoundRect(
            color = KoyomiColors.Accent,
            topLeft = Offset(activeLeft, trackTop),
            size = androidx.compose.ui.geometry.Size(activeWidth, trackHeight),
            cornerRadius = CornerRadius(trackHeight / 2f),
        )
        drawCircle(
            color = KoyomiColors.Accent,
            radius = thumbRadius,
            center = Offset(thumbCenterX, size.height / 2f),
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
            .background(
                color = if (selected) KoyomiColors.AccentSoft else KoyomiColors.Surface,
                shape = RoundedCornerShape(12.dp),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = item.title,
            modifier = Modifier.weight(1f),
            color = if (selected) KoyomiColors.Accent else KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        item.pageCount?.let { pageCount ->
            Text(
                text = stringResource(R.string.reader_page_count, pageCount),
                color = KoyomiColors.FgSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
private fun ReaderContentGroupHeader(
    title: String,
    subtitle: String,
    expanded: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                color = KoyomiColors.FgPrimary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = subtitle,
                modifier = Modifier.padding(top = 2.dp),
                color = KoyomiColors.FgSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }
        Icon(
            imageVector = if (expanded) ReaderIcons.ChevronDown else ReaderIcons.ChevronRight,
            contentDescription = null,
            tint = KoyomiColors.FgTertiary,
            modifier = Modifier.size(16.dp),
        )
    }
}

private data class ReaderContentGroup(
    val id: String,
    val title: String,
    val items: List<ReaderContentItem>,
)

private fun readerContentGroups(items: List<ReaderContentItem>): List<ReaderContentGroup> {
    val groups = mutableListOf<ReaderContentGroup>()
    items.forEach { item ->
        val title = item.majorTitle.orEmpty()
        val previous = groups.lastOrNull()
        if (title.isNotEmpty() && previous?.title == title) {
            groups[groups.lastIndex] = previous.copy(items = previous.items + item)
        } else {
            groups += ReaderContentGroup(
                id = if (title.isEmpty()) item.id else "$title:${item.id}",
                title = title,
                items = listOf(item),
            )
        }
    }
    return groups
}

internal fun readerProgressIndexAt(
    visualFraction: Float,
    maxIndex: Int,
    reversed: Boolean,
): Int {
    val clampedFraction = visualFraction.coerceIn(0f, 1f)
    val logicalFraction = if (reversed) 1f - clampedFraction else clampedFraction
    return (logicalFraction * maxIndex.coerceAtLeast(0)).roundToInt()
}
