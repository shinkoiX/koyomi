package app.koyomi.feature.reader.epub

import androidx.compose.foundation.background
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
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
import app.koyomi.feature.reader.ReaderContentStateSurface
import app.koyomi.feature.reader.ReaderIcons
import app.koyomi.feature.reader.ReaderProgressPill
import app.koyomi.feature.reader.ReaderResponsiveChrome
import app.koyomi.feature.reader.ReaderSelectionMenuMotionDurationMs
import app.koyomi.feature.reader.ReaderSelectionActionMenu
import app.koyomi.feature.reader.ReaderTranslationDialog
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.feature.reader.ReaderTranslationOverlay
import app.koyomi.feature.reader.ReaderTranslationUiState
import app.koyomi.feature.reader.rememberReaderChromeState
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.EpubSelection
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.TranslationSettingsStatus
import app.koyomi.shared.reader.readerSelectionMenuDefaults
import kotlinx.coroutines.delay

@Composable
fun EpubReaderRoute(
    onBack: () -> Unit,
    onBookStart: ((ReaderPosition) -> Unit)? = null,
    onBookEnd: ((ReaderPosition) -> Unit)? = null,
    publication: EpubPublication? = null,
    preloadedPublications: List<EpubPreloadedPublication> = emptyList(),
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
    translationState: ReaderTranslationUiState = ReaderTranslationUiState(),
    onTranslate: (String, ReaderTranslationOriginPoint?) -> Unit = { _, _ -> },
    onOpenTranslationTask: (String) -> Unit = {},
    onCancelTranslationTask: (String) -> Unit = {},
    onRetryTranslationTask: (String) -> Unit = {},
    onTranslationModelChange: (String, String) -> Unit = { _, _ -> },
    onCloseTranslation: () -> Unit = {},
    onCompleteTranslationFlight: (String) -> Unit = {},
    onChromeVisibilityChanged: (Boolean) -> Unit = {},
    onPositionChanged: (ReaderPosition) -> Unit = {},
    entries: List<app.koyomi.shared.reader.ReaderEntry> = emptyList(),
    onSelectEntry: (app.koyomi.shared.reader.ReaderEntry) -> Unit = {},
    onSelectSeriesBook: (String) -> Unit = {},
    onNavigateToChapter: (String, EpubNavigationTarget) -> Unit = { _, _ -> },
    onNavigationTargetConsumed: () -> Unit = {},
    isContentLoading: Boolean = false,
    contentError: String? = null,
    onRetryContent: () -> Unit = {},
    keepChromeVisible: Boolean = false,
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
    LaunchedEffect(publication, appearance) {
        viewModel.setReader(publication, appearance)
    }
    LaunchedEffect(boundaryMessage) {
        if (boundaryMessage != null) {
            delay(2_400)
            boundaryMessage = null
        }
    }

    KoyomiReaderTextTheme {
        EpubReaderScreen(
            state = state,
            preloadedPublications = preloadedPublications,
            boundaryMessage = boundaryMessage,
            selectionMenu = selectionMenu,
            translationSettings = translationSettings,
            translationState = translationState,
            onTranslate = onTranslate,
            onOpenTranslationTask = onOpenTranslationTask,
            onCompleteTranslationFlight = onCompleteTranslationFlight,
            onSelectionActionFinished = viewModel::clearSelection,
            onBack = onBack,
            onBridgeEvent = { event ->
                if (event is EpubBridgeEvent.InternalNavigation) {
                    onNavigateToChapter(
                        event.chapterId,
                        event.fragment
                            ?.let(EpubNavigationTarget::Fragment)
                            ?: EpubNavigationTarget.Start,
                    )
                }
                if (event == EpubBridgeEvent.NavigationTargetApplied) {
                    onNavigationTargetConsumed()
                }
                viewModel.onBridgeEvent(event)?.let(onPositionChanged)
            },
            hasPreviousBook = onBookStart != null,
            onPrevious = {
                when (val navigation = viewModel.navigatePrevious()) {
                    EpubReaderNavigation.PageTurnIssued -> Unit
                    is EpubReaderNavigation.Chapter ->
                        onNavigateToChapter(navigation.chapterId, navigation.target)
                    EpubReaderNavigation.BookBoundary -> {
                        val pos = state.position
                        if (onBookStart != null && pos != null && !isContentLoading) onBookStart(pos)
                        else boundaryMessage = startMessage
                    }
                }
            },
            hasNextBook = onBookEnd != null,
            onNext = {
                when (val navigation = viewModel.navigateNext()) {
                    EpubReaderNavigation.PageTurnIssued -> Unit
                    is EpubReaderNavigation.Chapter ->
                        onNavigateToChapter(navigation.chapterId, navigation.target)
                    EpubReaderNavigation.BookBoundary -> {
                        val end = state.position
                        if (onBookEnd != null && end != null && !isContentLoading) onBookEnd(end)
                        else boundaryMessage = endMessage
                    }
                }
            },
            onGoToPage = viewModel::goToPage,
            onOpenContents = { viewModel.showContents(true) },
            onOpenSettings = { viewModel.showSettings(true) },
            hasExplicitEntries = entries.isNotEmpty(),
            isContentLoading = isContentLoading,
            contentError = contentError,
            onRetryContent = onRetryContent,
            keepChromeVisible = keepChromeVisible,
            onChromeVisibilityChanged = onChromeVisibilityChanged,
            loadResource = loadResource,
            modifier = modifier,
        )
    }

    if (state.isContentsOpen) {
        val directory = app.koyomi.shared.reader.readerDirectory(
            state.chapters, state.selectedChapterId, state.position?.anchorIndex ?: 0, entries,
        )
        val hasExplicitNavigation = entries.isNotEmpty()
        val hasToc = hasExplicitNavigation || (!state.hasImplicitChaptersOnly && state.chapters.size > 1)
        val tocItems = if (state.hasImplicitChaptersOnly && !hasExplicitNavigation) emptyList() else directory.items
        ReaderContentDrawer(
            title = stringResource(R.string.reader_contents),
            itemPluralLabel = stringResource(R.string.reader_chapters_lowercase),
            items = tocItems,
            selectedId = directory.selectedId,
            hasToc = hasToc,
            volumes = state.series,
            onSelect = {
                viewModel.showContents(false)
                val entry = directory.targets[it]
                if (entry != null) onSelectEntry(entry) else onNavigateToChapter(it, EpubNavigationTarget.Start)
            },
            onSelectVolume = { id ->
                viewModel.showContents(false)
                onSelectSeriesBook(id)
            },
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
    translationState.activeTask?.let { activeTask ->
        ReaderTranslationDialog(
            task = activeTask,
            settings = translationSettings,
            onModelChange = { model -> onTranslationModelChange(activeTask.id, model) },
            onRetry = { onRetryTranslationTask(activeTask.id) },
            onCancel = { onCancelTranslationTask(activeTask.id) },
            onClose = onCloseTranslation,
        )
    }
}

@Composable
private fun EpubReaderScreen(
    state: EpubReaderUiState,
    preloadedPublications: List<EpubPreloadedPublication>,
    boundaryMessage: String?,
    selectionMenu: ReaderSelectionMenuSettings,
    translationSettings: TranslationSettingsStatus?,
    translationState: ReaderTranslationUiState,
    onTranslate: (String, ReaderTranslationOriginPoint?) -> Unit,
    onOpenTranslationTask: (String) -> Unit,
    onCompleteTranslationFlight: (String) -> Unit,
    onSelectionActionFinished: () -> Unit,
    onBack: () -> Unit,
    onBridgeEvent: (EpubBridgeEvent) -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    hasPreviousBook: Boolean,
    hasNextBook: Boolean,
    onGoToPage: (Int) -> Unit,
    onOpenContents: () -> Unit,
    onOpenSettings: () -> Unit,
    hasExplicitEntries: Boolean,
    isContentLoading: Boolean,
    contentError: String?,
    onRetryContent: () -> Unit,
    keepChromeVisible: Boolean,
    onChromeVisibilityChanged: (Boolean) -> Unit,
    loadResource: suspend (String) -> ByteArray,
    modifier: Modifier = Modifier,
) {
    val chromeState = rememberReaderChromeState(
        holdVisible =
            (!isContentLoading && contentError == null && state.selection != null) ||
                state.isContentsOpen ||
                state.isSettingsOpen,
    )
    val chromeVisible = keepChromeVisible || chromeState.isVisible
    LaunchedEffect(isContentLoading) {
        if (isContentLoading) chromeState.hide()
    }
    LaunchedEffect(chromeVisible) {
        onChromeVisibilityChanged(chromeVisible)
    }
    var displayedSelection by remember { mutableStateOf<EpubSelection?>(null) }
    var containerOriginInWindow by remember { mutableStateOf(Offset.Zero) }
    LaunchedEffect(state.selection) {
        state.selection?.let { displayedSelection = it }
    }
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .onGloballyPositioned { containerOriginInWindow = it.positionInWindow() }
            .background(state.appearance.backgroundColor.composeColor()),
    ) {
        val tablet = maxWidth >= 768.dp
        RestrictedEpubWebView(
            config = EpubRendererConfig(
                appearance = state.appearance,
                restorePosition = state.position.takeIf {
                    state.paragraphCount > 0
                },
                restoreToken = state.restoreToken,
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
                        navigationTarget = state.navigationTarget,
                        restoreToken = state.restoreToken,
                    )
                },
                preloadedPublications = preloadedPublications,
                previousBookLabel = if (hasPreviousBook) stringResource(R.string.reader_previous_book) else null,
                nextBookLabel = if (hasNextBook) stringResource(R.string.reader_next_book) else null,
                scrollNavigationLabels = EpubScrollNavigationLabels(
                    firstChapter = stringResource(R.string.reader_pull_first_chapter),
                    lastChapter = stringResource(R.string.reader_pull_last_chapter),
                    pullNext = stringResource(R.string.reader_pull_next_chapter),
                    pullPrevious = stringResource(R.string.reader_pull_previous_chapter),
                    releaseNext = stringResource(R.string.reader_release_next_chapter),
                    releasePrevious = stringResource(
                        R.string.reader_release_previous_chapter,
                    ),
                ),
            ),
            command = state.command,
            onEvent = { event ->
                when (event) {
                    EpubBridgeEvent.ReaderUiToggleRequested -> chromeState.toggle()
                    EpubBridgeEvent.ReaderActivity -> chromeState.activity()
                    EpubBridgeEvent.ReaderUiHideRequested -> chromeState.hide()
                    EpubBridgeEvent.PreviousPageRequested -> onPrevious()
                    EpubBridgeEvent.NextPageRequested -> onNext()
                    else -> Unit
                }
                onBridgeEvent(event)
            },
            loadResource = loadResource,
            modifier = Modifier.fillMaxSize(),
        )

        ReaderContentStateSurface(
            isLoading = isContentLoading,
            error = contentError,
            backgroundColor = state.appearance.backgroundColor.composeColor(),
            onRetry = onRetryContent,
            modifier = Modifier.fillMaxSize(),
        )

        val hasToc = hasExplicitEntries || (!state.hasImplicitChaptersOnly && state.chapters.size > 1)
        ReaderResponsiveChrome(
            visible = chromeVisible,
            tablet = tablet,
            title = state.title,
            contentTitle = state.chapterTitle,
            contentsIcon = ReaderIcons.List,
            contentsDescription = stringResource(
                if (!hasToc && state.series.size > 1) R.string.reader_volumes else R.string.reader_contents,
            ),
            onBack = onBack,
            onOpenContents = onOpenContents,
            onOpenSettings = onOpenSettings,
            onActivity = chromeState::activity,
            modifier = Modifier.fillMaxSize(),
        )
        ReaderProgressPill(
            visible =
                chromeVisible &&
                    !isContentLoading &&
                    contentError == null &&
                    state.mode == EpubReadingMode.PageTurn,
            currentIndex = state.pageIndex,
            count = state.pageCount,
            reversed = state.direction == EpubReadingDirection.Vertical,
            onIndexChange = onGoToPage,
            onActivity = chromeState::activity,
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
        AnimatedVisibility(
            visible = !isContentLoading && contentError == null && state.selection != null,
            modifier = Modifier
                .align(Alignment.TopCenter)
                .padding(
                    top = displayedSelection
                        ?.takeIf { it.bottomPx > it.topPx }
                        ?.let {
                            val anchoredTop = if (it.topPx >= 80f) {
                                it.topPx - 64f
                            } else {
                                it.bottomPx + 12f
                            }
                            anchoredTop.coerceIn(
                                12f,
                                (maxHeight.value - 80f).coerceAtLeast(12f),
                            ).dp
                        }
                        ?: (maxHeight - 104.dp),
                    start = 12.dp,
                    end = 12.dp,
                ),
            enter = fadeIn(
                tween(
                    durationMillis = ReaderSelectionMenuMotionDurationMs,
                    easing = LinearEasing,
                ),
            ),
            exit = fadeOut(
                tween(
                    durationMillis = ReaderSelectionMenuMotionDurationMs,
                    easing = LinearEasing,
                ),
            ),
        ) {
            displayedSelection?.let { selection ->
                ReaderSelectionActionMenu(
                    selection = selection,
                    settings = selectionMenu,
                    translationSettings = translationSettings,
                    onTranslate = onTranslate,
                    onActionFinished = onSelectionActionFinished,
                )
            }
        }
        ReaderTranslationOverlay(
            state = translationState,
            tablet = tablet,
            chromeVisible = chromeVisible,
            containerOriginInRoot = containerOriginInWindow,
            onOpenTask = onOpenTranslationTask,
            onCompleteFlight = onCompleteTranslationFlight,
        )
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
                    color = KoyomiColors.AccentVivid,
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
