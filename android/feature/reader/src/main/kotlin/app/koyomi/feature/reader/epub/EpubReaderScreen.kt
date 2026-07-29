package app.koyomi.feature.reader.epub

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.Fullscreen
import androidx.compose.material.icons.outlined.FullscreenExit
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiReaderTextTheme
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderBoundaryToast
import app.koyomi.feature.reader.ReaderContentDrawer
import app.koyomi.feature.reader.ReaderProgressControl
import app.koyomi.feature.reader.ReaderSelectionActionMenu
import app.koyomi.feature.reader.ReaderTranslationDialog
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.TranslationSettingsStatus
import app.koyomi.shared.reader.readerSelectionMenuDefaults
import kotlinx.coroutines.delay

@Composable
fun EpubReaderRoute(
    onBack: () -> Unit,
    publication: EpubPublication? = null,
    appearance: EpubReaderAppearanceSettings,
    editorAppearance: EpubReaderAppearanceSettings = appearance,
    settingsScope: ReaderSettingsScope = ReaderSettingsScope.Global,
    shelfSettingsAvailable: Boolean = false,
    scopeChangePending: Boolean = false,
    onAppearanceChange: (
        EpubAppearanceSettingKey,
        EpubReaderAppearanceSettings,
    ) -> Unit = { _, _ -> },
    onSettingsScopeChange: (ReaderSettingsScope) -> Unit = {},
    onConfirmSettingsScopeChange: () -> Unit = {},
    onCancelSettingsScopeChange: () -> Unit = {},
    onResetSettings: () -> Unit = {},
    selectionMenu: ReaderSelectionMenuSettings = readerSelectionMenuDefaults,
    translationSettings: TranslationSettingsStatus? = null,
    translationText: String = "",
    translationError: String? = null,
    isTranslationOpen: Boolean = false,
    isTranslationStreaming: Boolean = false,
    translationSelectedModel: String = "",
    onTranslationModelChange: (String) -> Unit = {},
    onTranslate: (String) -> Unit = {},
    onCloseTranslation: () -> Unit = {},
    isFullscreen: Boolean = false,
    onToggleFullscreen: () -> Unit = {},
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
    var boundaryMessage by remember { mutableStateOf<String?>(null) }
    val startMessage = stringResource(R.string.reader_start_of_book)
    val endMessage = stringResource(R.string.reader_end_of_book)
    LaunchedEffect(publication) { viewModel.setPublication(publication) }
    LaunchedEffect(appearance) { viewModel.setAppearance(appearance) }
    LaunchedEffect(boundaryMessage) {
        if (boundaryMessage != null) {
            delay(2_400)
            boundaryMessage = null
        }
    }

    KoyomiReaderTextTheme {
        EpubReaderScreen(
            state = state,
            boundaryMessage = boundaryMessage,
            selectionMenu = selectionMenu,
            translationSettings = translationSettings,
            onTranslate = onTranslate,
            onBack = onBack,
            onBridgeEvent = { event ->
                if (
                    event == EpubBridgeEvent.FullscreenToggleRequested &&
                    state.appearance.doubleClickFullscreenMode
                ) {
                    onToggleFullscreen()
                }
                if (event is EpubBridgeEvent.InternalNavigation) {
                    onNavigateToChapter(event.chapterId, event.fragment)
                }
                if (event == EpubBridgeEvent.TargetFragmentApplied) {
                    onTargetFragmentConsumed()
                }
                viewModel.onBridgeEvent(event)?.let(onPositionChanged)
            },
            onPrevious = {
                when {
                    state.pageIndex > 0 -> viewModel.previousPage()
                    state.previousChapterId != null ->
                        onNavigateToChapter(checkNotNull(state.previousChapterId), null)
                    else -> boundaryMessage = startMessage
                }
            },
            onNext = {
                when {
                    state.pageIndex + 1 < state.pageCount -> viewModel.nextPage()
                    state.nextChapterId != null ->
                        onNavigateToChapter(checkNotNull(state.nextChapterId), null)
                    else -> boundaryMessage = endMessage
                }
            },
            onGoToPage = viewModel::goToPage,
            onOpenContents = { viewModel.showContents(true) },
            onOpenSettings = { viewModel.showSettings(true) },
            isFullscreen = isFullscreen,
            onToggleFullscreen = onToggleFullscreen,
            loadResource = loadResource,
            modifier = modifier,
        )
    }

    if (state.isContentsOpen) {
        ReaderContentDrawer(
            title = stringResource(R.string.reader_contents),
            items = state.chapters,
            selectedId = state.selectedChapterId,
            onSelect = { onNavigateToChapter(it, null) },
            onDismiss = { viewModel.showContents(false) },
        )
    }
    if (state.isSettingsOpen) {
        EpubSettingsSheet(
            settings = editorAppearance,
            scope = settingsScope,
            shelfAvailable = shelfSettingsAvailable,
            scopeChangePending = scopeChangePending,
            onDismiss = { viewModel.showSettings(false) },
            onUpdate = onAppearanceChange,
            onScopeChange = onSettingsScopeChange,
            onConfirmScopeChange = onConfirmSettingsScopeChange,
            onCancelScopeChange = onCancelSettingsScopeChange,
            onReset = onResetSettings,
        )
    }
    if (isTranslationOpen) {
        ReaderTranslationDialog(
            text = translationText,
            error = translationError,
            isStreaming = isTranslationStreaming,
            settings = translationSettings,
            selectedModel = translationSelectedModel,
            onModelChange = onTranslationModelChange,
            onClose = onCloseTranslation,
        )
    }
}

@Composable
private fun EpubReaderScreen(
    state: EpubReaderUiState,
    boundaryMessage: String?,
    selectionMenu: ReaderSelectionMenuSettings,
    translationSettings: TranslationSettingsStatus?,
    onTranslate: (String) -> Unit,
    onBack: () -> Unit,
    onBridgeEvent: (EpubBridgeEvent) -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onGoToPage: (Int) -> Unit,
    onOpenContents: () -> Unit,
    onOpenSettings: () -> Unit,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
    loadResource: suspend (String) -> ByteArray,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(state.appearance.backgroundColor.composeColor()),
    ) {
        RestrictedEpubWebView(
            config = EpubRendererConfig(
                appearance = state.appearance,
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
            onOpenContents = onOpenContents,
            onOpenSettings = onOpenSettings,
            isFullscreen = isFullscreen,
            onToggleFullscreen = onToggleFullscreen,
            modifier = Modifier.align(Alignment.TopCenter),
        )
        ReaderBottomBar(
            state = state,
            onPrevious = onPrevious,
            onNext = onNext,
            onGoToPage = onGoToPage,
            modifier = Modifier.align(Alignment.BottomCenter),
        )

        boundaryMessage?.let {
            ReaderBoundaryToast(
                message = it,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 92.dp),
            )
        }
        state.blockedNavigation?.let {
            ReaderMessageSurface(
                text = stringResource(R.string.reader_link_unavailable),
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
        state.selection?.let { selection ->
            ReaderSelectionActionMenu(
                selection = selection,
                settings = selectionMenu,
                translationSettings = translationSettings,
                onTranslate = onTranslate,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = 104.dp, start = 12.dp, end = 12.dp),
            )
        }
    }
}

@Composable
private fun ReaderTopBar(
    state: EpubReaderUiState,
    onBack: () -> Unit,
    onOpenContents: () -> Unit,
    onOpenSettings: () -> Unit,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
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
            IconButton(onClick = onOpenContents) {
                Icon(
                    Icons.AutoMirrored.Outlined.MenuBook,
                    contentDescription = stringResource(R.string.reader_contents),
                )
            }
            IconButton(onClick = onToggleFullscreen) {
                Icon(
                    if (isFullscreen) {
                        Icons.Outlined.FullscreenExit
                    } else {
                        Icons.Outlined.Fullscreen
                    },
                    contentDescription = stringResource(
                        if (isFullscreen) {
                            R.string.reader_exit_fullscreen
                        } else {
                            R.string.reader_enter_fullscreen
                        },
                    ),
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
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onGoToPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .navigationBarsPadding()
            .padding(bottom = 24.dp)
            .widthIn(max = 512.dp),
        color = KoyomiColors.Surface.copy(alpha = 0.96f),
        shape = RoundedCornerShape(KoyomiRadii.Pill),
        shadowElevation = 8.dp,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onPrevious) {
                Icon(
                    Icons.AutoMirrored.Outlined.KeyboardArrowLeft,
                    contentDescription = stringResource(R.string.reader_previous_page),
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                ReaderProgressControl(
                    currentIndex = state.pageIndex,
                    count = state.pageCount,
                    reversed = state.direction == app.koyomi.shared.reader.EpubReadingDirection.Vertical,
                    onIndexChange = onGoToPage,
                    modifier = Modifier.width(220.dp),
                )
                Text(
                    text = stringResource(
                        R.string.reader_page_progress,
                        state.pageIndex + 1,
                        state.pageCount,
                        ((state.pageIndex + 1f) / state.pageCount * 100).toInt(),
                    ),
                    color = KoyomiColors.FgSecondary,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            IconButton(onClick = onNext) {
                Icon(
                    Icons.AutoMirrored.Outlined.KeyboardArrowRight,
                    contentDescription = stringResource(R.string.reader_next_page),
                )
            }
        }
    }
}

@Composable
private fun ReaderMessageSurface(
    text: String,
    modifier: Modifier,
    label: String? = null,
) {
    Surface(
        modifier = modifier
            .navigationBarsPadding()
            .padding(bottom = 104.dp, start = 16.dp, end = 16.dp)
            .widthIn(max = 620.dp),
        color = KoyomiColors.FgPrimary,
        shape = RoundedCornerShape(KoyomiRadii.Panel),
        shadowElevation = 8.dp,
    ) {
        Column(Modifier.padding(16.dp)) {
            label?.let {
                Text(
                    text = it,
                    color = KoyomiColors.Accent,
                    style = MaterialTheme.typography.labelMedium,
                )
            }
            Text(
                text = text,
                color = KoyomiColors.Surface,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}

private fun app.koyomi.shared.reader.ReaderBackgroundColor.composeColor() = when (this) {
    app.koyomi.shared.reader.ReaderBackgroundColor.Light -> KoyomiColors.SurfaceReader
    app.koyomi.shared.reader.ReaderBackgroundColor.Warm -> KoyomiColors.SurfaceReaderWarm
    app.koyomi.shared.reader.ReaderBackgroundColor.Dark -> KoyomiColors.SurfaceReaderDark
}
