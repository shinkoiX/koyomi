package app.koyomi.feature.reader.epub

import androidx.compose.foundation.background
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.TextFields
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiReaderTextTheme
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode

@Composable
fun EpubReaderRoute(
    onBack: () -> Unit,
    publication: EpubPublication? = null,
    modifier: Modifier = Modifier,
    viewModel: EpubReaderViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(publication) { viewModel.setPublication(publication) }

    KoyomiReaderTextTheme {
        EpubReaderScreen(
            state = state,
            onBack = onBack,
            onBridgeEvent = viewModel::onBridgeEvent,
            onDirectionChange = viewModel::setDirection,
            onModeChange = viewModel::setMode,
            onNextPage = viewModel::nextPage,
            onPreviousPage = viewModel::previousPage,
            onSelectAcrossPages = viewModel::selectAcrossPages,
            onTestBlockedNavigation = viewModel::testBlockedNavigation,
            onSettingsVisibilityChange = viewModel::showSettings,
            onToggleStressPublication = viewModel::toggleStressPublication,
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
    onSelectAcrossPages: () -> Unit,
    onTestBlockedNavigation: () -> Unit,
    onSettingsVisibilityChange: (Boolean) -> Unit,
    onToggleStressPublication: () -> Unit,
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
                paragraphCount = state.paragraphCount,
                publication = state.paragraphs?.let {
                    EpubPublication(
                        title = state.title,
                        author = state.author,
                        chapterTitle = state.chapterTitle,
                        contentRevision = state.contentRevision,
                        paragraphs = it,
                    )
                },
            ),
            rendererReady = state.isRendererReady,
            command = state.command,
            onEvent = onBridgeEvent,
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
                    text = "External navigation blocked · local reader origin retained",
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
                            "Cross-page selection · pages ${selection.startPage + 1}–${selection.endPage + 1}"
                        } else {
                            "Touch selection · page ${selection.startPage + 1}"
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
            onSelectAcrossPages = onSelectAcrossPages,
            onTestBlockedNavigation = onTestBlockedNavigation,
            onToggleStressPublication = onToggleStressPublication,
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
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back")
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = state.title,
                    color = KoyomiColors.FgPrimary,
                    maxLines = 1,
                    style = MaterialTheme.typography.titleSmall,
                )
                Text(
                    text = "${state.direction.name} ${state.mode.name} · " +
                        "${state.paragraphCount} fragments · " +
                        "${state.viewportWidth}×${state.viewportHeight}",
                    color = KoyomiColors.FgTertiary,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            Surface(
                color = if (state.isRendererReady) KoyomiColors.SuccessSoft else KoyomiColors.DangerSoft,
                shape = RoundedCornerShape(KoyomiRadii.Pill),
            ) {
                Text(
                    text = if (state.isRendererReady) "${state.layoutDurationMs} ms" else "Starting",
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                    color = if (state.isRendererReady) KoyomiColors.Success else KoyomiColors.Danger,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            IconButton(onClick = onOpenSettings) {
                Icon(Icons.Outlined.Settings, contentDescription = "Reader settings")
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
                Icon(Icons.AutoMirrored.Outlined.KeyboardArrowLeft, contentDescription = "Previous page")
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
                Icon(Icons.AutoMirrored.Outlined.KeyboardArrowRight, contentDescription = "Next page")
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
    onSelectAcrossPages: () -> Unit,
    onTestBlockedNavigation: () -> Unit,
    onToggleStressPublication: () -> Unit,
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
            Text("EPUB risk controls", style = MaterialTheme.typography.titleLarge)
            SettingChips(
                title = "Writing direction",
                values = EpubReadingDirection.entries,
                selected = state.direction,
                onSelect = onDirectionChange,
            )
            SettingChips(
                title = "Reading mode",
                values = EpubReadingMode.entries,
                selected = state.mode,
                onSelect = onModeChange,
            )
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
            Button(
                onClick = {
                    onSelectAcrossPages()
                    onDismiss()
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Icon(Icons.Outlined.TextFields, contentDescription = null)
                Spacer(Modifier.size(8.dp))
                Text("Select sample across pages")
            }
            Button(
                onClick = onToggleStressPublication,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    if (state.paragraphCount > 72) {
                        "Restore normal publication"
                    } else {
                        "Load 2,000-paragraph stress publication"
                    },
                )
            }
            Button(
                onClick = {
                    onTestBlockedNavigation()
                    onDismiss()
                },
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Test blocked external navigation")
            }
            Text(
                text = "Local asset origin only · file access off · network blocked · typed bridge",
                color = KoyomiColors.FgTertiary,
                style = MaterialTheme.typography.labelSmall,
            )
            Spacer(Modifier.size(12.dp))
        }
    }
}

@Composable
private fun <T> SettingChips(
    title: String,
    values: List<T>,
    selected: T,
    onSelect: (T) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, color = KoyomiColors.FgSecondary, style = MaterialTheme.typography.labelMedium)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            values.forEach { value ->
                FilterChip(
                    selected = selected == value,
                    onClick = { onSelect(value) },
                    label = { Text(value.toString()) },
                )
            }
        }
    }
}
