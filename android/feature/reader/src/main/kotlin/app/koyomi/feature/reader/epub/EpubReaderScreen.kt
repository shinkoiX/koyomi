package app.koyomi.feature.reader.epub

import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiReaderTextTheme
import app.koyomi.feature.reader.R
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.ReaderPosition

@Composable
fun EpubReaderRoute(
    onBack: () -> Unit,
    publication: EpubPublication? = null,
    onPositionChanged: (ReaderPosition) -> Unit = {},
    onNavigateToChapter: (String, String?) -> Unit = { _, _ -> },
    onTargetFragmentConsumed: () -> Unit = {},
    loadResource: suspend (String) -> ByteArray = {
        error("No EPUB resource loader is configured.")
    },
    modifier: Modifier = Modifier,
    viewModel: EpubReaderViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(publication) { viewModel.setPublication(publication) }

    KoyomiReaderTextTheme {
        EpubReaderScreen(
            state = state,
            onBack = onBack,
            onBridgeEvent = { event ->
                if (event is EpubBridgeEvent.InternalNavigation) {
                    onNavigateToChapter(event.chapterId, event.fragment)
                }
                if (event == EpubBridgeEvent.TargetFragmentApplied) {
                    onTargetFragmentConsumed()
                }
                viewModel.onBridgeEvent(event)?.let(onPositionChanged)
            },
            onDirectionChange = viewModel::setDirection,
            onModeChange = viewModel::setMode,
            onNextPage = viewModel::nextPage,
            onPreviousPage = viewModel::previousPage,
            onSettingsVisibilityChange = viewModel::showSettings,
            loadResource = loadResource,
            modifier = modifier,
        )
    }
}

@Composable
private fun EpubReaderScreen(
    state: EpubReaderUiState,
    onBack: () -> Unit,
    onBridgeEvent: (EpubBridgeEvent) -> Unit,
    onDirectionChange: (EpubReadingDirection) -> Unit,
    onModeChange: (EpubReadingMode) -> Unit,
    onNextPage: () -> Unit,
    onPreviousPage: () -> Unit,
    onSettingsVisibilityChange: (Boolean) -> Unit,
    loadResource: suspend (String) -> ByteArray,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(KoyomiColors.SurfaceReader),
    ) {
        RestrictedEpubWebView(
            config = EpubRendererConfig(
                direction = state.direction,
                mode = state.mode,
                restorePosition = state.position,
                publication = state.paragraphs?.let {
                    EpubPublication(
                        bookId = state.bookId,
                        title = state.title,
                        author = state.author,
                        chapters = state.chapters,
                        selectedChapterId = state.selectedChapterId,
                        chapterTitle = state.chapterTitle,
                        contentRevision = state.contentRevision,
                        paragraphs = it,
                        restoredPosition = null,
                        targetFragment = state.targetFragment,
                    )
                },
            ),
            rendererReady = state.isRendererReady,
            command = state.command,
            onEvent = onBridgeEvent,
            loadResource = loadResource,
            modifier = Modifier.fillMaxSize(),
        )

        ReaderTopBar(
            state = state,
            onBack = onBack,
            onOpenSettings = { onSettingsVisibilityChange(true) },
            modifier = Modifier.align(Alignment.TopCenter),
        )
        ReaderBottomBar(
            state = state,
            onPreviousPage = onPreviousPage,
            onNextPage = onNextPage,
            modifier = Modifier.align(Alignment.BottomCenter),
        )

        state.blockedNavigation?.let {
            Surface(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 92.dp, start = 16.dp, end = 16.dp)
                    .widthIn(max = 620.dp),
                color = KoyomiColors.FgPrimary,
                shape = RoundedCornerShape(KoyomiRadii.Panel),
                shadowElevation = 8.dp,
            ) {
                Text(
                    text = stringResource(R.string.reader_link_unavailable),
                    modifier = Modifier.padding(16.dp),
                    color = KoyomiColors.Surface,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }

        state.selection?.let { selection ->
            Surface(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 92.dp, start = 16.dp, end = 16.dp)
                    .widthIn(max = 620.dp),
                color = KoyomiColors.FgPrimary,
                shape = RoundedCornerShape(KoyomiRadii.Panel),
                shadowElevation = 8.dp,
            ) {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        text = if (selection.spansPages) {
                            stringResource(
                                R.string.reader_cross_page_selection,
                                selection.startPage + 1,
                                selection.endPage + 1,
                            )
                        } else {
                            stringResource(
                                R.string.reader_touch_selection,
                                selection.startPage + 1,
                            )
                        },
                        color = KoyomiColors.Accent,
                        style = MaterialTheme.typography.labelMedium,
                    )
                    Text(
                        text = selection.text,
                        color = KoyomiColors.Surface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                }
            }
        }
    }

    if (state.isSettingsOpen) {
        EpubSettingsSheet(
            state = state,
            onDismiss = { onSettingsVisibilityChange(false) },
            onDirectionChange = onDirectionChange,
            onModeChange = onModeChange,
        )
    }
}

@Composable
private fun ReaderTopBar(
    state: EpubReaderUiState,
    onBack: () -> Unit,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding(),
        color = KoyomiColors.Surface.copy(alpha = 0.96f),
        shadowElevation = 2.dp,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onBack) {
                Icon(
                    Icons.AutoMirrored.Outlined.ArrowBack,
                    contentDescription = stringResource(R.string.reader_back),
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = state.title,
                    color = KoyomiColors.FgPrimary,
                    maxLines = 1,
                    style = MaterialTheme.typography.titleSmall,
                )
                Text(
                    text = state.chapterTitle,
                    color = KoyomiColors.FgTertiary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            IconButton(onClick = onOpenSettings) {
                Icon(
                    Icons.Outlined.Settings,
                    contentDescription = stringResource(R.string.reader_reading_settings),
                )
            }
        }
    }
}

@Composable
private fun ReaderBottomBar(
    state: EpubReaderUiState,
    onPreviousPage: () -> Unit,
    onNextPage: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .navigationBarsPadding()
            .padding(bottom = 12.dp),
        color = KoyomiColors.Surface.copy(alpha = 0.96f),
        shape = RoundedCornerShape(KoyomiRadii.Pill),
        shadowElevation = 8.dp,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(
                onClick = onPreviousPage,
                enabled = state.pageIndex > 0,
            ) {
                Icon(
                    Icons.AutoMirrored.Outlined.KeyboardArrowLeft,
                    contentDescription = stringResource(R.string.reader_previous_page),
                )
            }
            Text(
                text = "${state.pageIndex + 1} / ${state.pageCount}",
                modifier = Modifier.padding(horizontal = 12.dp),
                color = KoyomiColors.FgSecondary,
                style = MaterialTheme.typography.labelMedium,
            )
            IconButton(
                onClick = onNextPage,
                enabled = state.pageIndex + 1 < state.pageCount,
            ) {
                Icon(
                    Icons.AutoMirrored.Outlined.KeyboardArrowRight,
                    contentDescription = stringResource(R.string.reader_next_page),
                )
            }
        }
    }
}

@Composable
@OptIn(ExperimentalMaterial3Api::class)
private fun EpubSettingsSheet(
    state: EpubReaderUiState,
    onDismiss: () -> Unit,
    onDirectionChange: (EpubReadingDirection) -> Unit,
    onModeChange: (EpubReadingMode) -> Unit,
) {
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = KoyomiColors.Surface,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 24.dp)
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(18.dp),
        ) {
            Text(
                stringResource(R.string.reader_reading_settings),
                style = MaterialTheme.typography.titleLarge,
            )
            SettingChips(
                title = stringResource(R.string.reader_writing_direction),
                values = EpubReadingDirection.entries,
                selected = state.direction,
                label = { it.localizedName() },
                onSelect = onDirectionChange,
            )
            SettingChips(
                title = stringResource(R.string.reader_reading_mode),
                values = EpubReadingMode.entries,
                selected = state.mode,
                label = { it.localizedName() },
                onSelect = onModeChange,
            )
        }
    }
}

@Composable
private fun <T> SettingChips(
    title: String,
    values: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, color = KoyomiColors.FgSecondary, style = MaterialTheme.typography.labelMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            values.forEach { value ->
                FilterChip(
                    selected = selected == value,
                    onClick = { onSelect(value) },
                    label = { Text(label(value)) },
                )
            }
        }
    }
}

@Composable
private fun EpubReadingDirection.localizedName(): String =
    when (this) {
        EpubReadingDirection.Horizontal -> stringResource(R.string.reader_horizontal)
        EpubReadingDirection.Vertical -> stringResource(R.string.reader_vertical)
    }

@Composable
private fun EpubReadingMode.localizedName(): String =
    when (this) {
        EpubReadingMode.Scroll -> stringResource(R.string.reader_scroll)
        EpubReadingMode.PageTurn -> stringResource(R.string.reader_page_turn)
    }
