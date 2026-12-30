package app.koyomi.feature.reader.manga

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.foundation.focusable
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiReaderTextTheme
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderBoundaryToast
import app.koyomi.feature.reader.ReaderContentDrawer
import app.koyomi.feature.reader.ReaderContentStateSurface
import app.koyomi.feature.reader.ReaderTranslationDialog
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.feature.reader.ReaderTranslationOverlay
import app.koyomi.feature.reader.ReaderTranslationUiState
import app.koyomi.feature.reader.rememberReaderChromeState
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaPageLoadProgress
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.ReaderCacheSettings
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSeriesVolumeItem
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.TranslationSettingsStatus
import app.koyomi.shared.reader.buildReaderPreloadIndexSequence
import app.koyomi.shared.reader.readerCacheSettingsDefaults
import app.koyomi.shared.reader.readerSelectionMenuDefaults
import app.koyomi.shared.reader.resolve
import kotlinx.coroutines.delay
import androidx.compose.ui.res.stringResource

@Composable
fun MangaReaderRoute(
    onBack: () -> Unit,
    onBookStart: ((ReaderPosition) -> Unit)? = null,
    onBookEnd: ((ReaderPosition) -> Unit)? = null,
    publication: MangaPublication? = null,
    appearance: MangaReaderAppearanceSettings,
    editorAppearance: MangaReaderAppearanceSettings = appearance,
    settingsScope: ReaderSettingsScope = ReaderSettingsScope.Global,
    shelfSettingsAvailable: Boolean = false,
    scopeChangePending: Boolean = false,
    onAppearanceChange: (
        MangaAppearanceSettingKey,
        MangaReaderAppearanceSettings,
    ) -> Unit = { _, _ -> },
    onSettingsScopeChange: (ReaderSettingsScope) -> Unit = {},
    onConfirmSettingsScopeChange: () -> Unit = {},
    onCancelSettingsScopeChange: () -> Unit = {},
    onResetSettings: () -> Unit = {},
    selectionMenu: ReaderSelectionMenuSettings = readerSelectionMenuDefaults,
    translationSettings: TranslationSettingsStatus? = null,
    translationState: ReaderTranslationUiState = ReaderTranslationUiState(),
    onTranslateImage: (Int, ReaderTranslationOriginPoint?) -> Unit = { _, _ -> },
    onOpenTranslationTask: (String) -> Unit = {},
    onCancelTranslationTask: (String) -> Unit = {},
    onRetryTranslationTask: (String) -> Unit = {},
    onTranslationModelChange: (String, String) -> Unit = { _, _ -> },
    onCloseTranslation: () -> Unit = {},
    onCompleteTranslationFlight: (String) -> Unit = {},
    onChromeVisibilityChanged: (Boolean) -> Unit = {},
    onSelectEntry: (app.koyomi.shared.reader.ReaderEntry) -> Unit = {},
    onSelectSeriesBook: (String) -> Unit = {},
    onNavigateToVolume: (String, MangaReaderRequestOptions) -> Unit = { _, _ -> },
    pageImages: Map<Int, ByteArray> = emptyMap(),
    pageProgress: Map<Int, MangaPageLoadProgress> = emptyMap(),
    loadingPageIndexes: Set<Int> = emptySet(),
    pageErrors: Map<Int, String> = emptyMap(),
    onRequestPage: (Int) -> Unit = {},
    onCacheWindowChange: (Set<Int>) -> Unit = {},
    onRetryPage: (Int) -> Unit = {},
    onPositionChanged: (ReaderPosition) -> Unit = {},
    onReaderOptionsChanged: (MangaReaderRequestOptions, ReaderPosition?) -> Unit = { _, _ -> },
    isContentLoading: Boolean = false,
    contentError: String? = null,
    onRetryContent: () -> Unit = {},
    keepChromeVisible: Boolean = false,
    cacheSettings: ReaderCacheSettings = readerCacheSettingsDefaults,
    modifier: Modifier = Modifier,
    viewModel: MangaReaderViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val publicationSynced = state.matchesPublication(publication)
    var boundaryMessage by remember { mutableStateOf<String?>(null) }
    var imageActionPageIndex by remember { mutableStateOf<Int?>(null) }
    val startMessage = stringResource(R.string.reader_start_of_volume)
    val endMessage = stringResource(R.string.reader_end_of_volume)
    LaunchedEffect(publication) {
        val jumping = publication?.restoreToken != null &&
            publication.restoreToken != viewModel.state.value.restoreToken && publication.isEntryJump
        viewModel.setPublication(publication)
        if (jumping) viewModel.currentPosition()?.let(onPositionChanged)
    }
    LaunchedEffect(appearance) {
        onReaderOptionsChanged(
            viewModel.setAppearance(appearance),
            viewModel.currentPosition(),
        )
    }
    LaunchedEffect(boundaryMessage) {
        if (boundaryMessage != null) {
            delay(2_400)
            boundaryMessage = null
        }
    }
    LaunchedEffect(
        state.bookId,
        state.contentRevision,
        state.selectedVolumeId,
        state.spreadIndex,
        state.spreads,
        publicationSynced,
        pageImages.keys,
        loadingPageIndexes,
        pageErrors.keys,
        cacheSettings,
        isContentLoading,
    ) {
        if (isContentLoading || !publicationSynced) return@LaunchedEffect
        val activePageIndexes = state.spreads
            .getOrNull(state.spreadIndex)
            ?.pages
            ?.map { it.index }
            .orEmpty()
            .toSet()
        onCacheWindowChange(activePageIndexes)
        val currentPagePosition = state.pages.indexOfFirst { it.index in activePageIndexes }
        val preloadPageIndexes = if (currentPagePosition < 0) {
            emptyList()
        } else {
            buildReaderPreloadIndexSequence(
                totalCount = state.pages.size,
                currentIndex = currentPagePosition,
                aheadLimit = cacheSettings.mangaPreloadAheadPageCount,
                behindLimit = cacheSettings.mangaKeepBehindPageCount,
            ).mapNotNull(state.pages::getOrNull)
                .map { it.index }
        }
        (activePageIndexes + preloadPageIndexes)
            .filterNot { pageIndex ->
                pageIndex in pageImages ||
                    pageIndex in loadingPageIndexes ||
                    pageIndex in pageErrors
            }
            .forEach(onRequestPage)
    }

    KoyomiReaderTextTheme {
        MangaReaderScreen(
            state = state,
            pageImages = pageImages,
            pageProgress = pageProgress,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            boundaryMessage = boundaryMessage,
            editorAppearance = editorAppearance,
            settingsScope = settingsScope,
            shelfSettingsAvailable = shelfSettingsAvailable,
            scopeChangePending = scopeChangePending,
            onBack = onBack,
            hasPreviousBook = onBookStart != null,
            onPrevious = {
                if (publicationSynced) {
                    when {
                        state.readingMode == MangaReadingMode.PageTurn && state.spreadIndex > 0 ->
                            viewModel.previousSpread()?.let(onPositionChanged)
                        state.previousVolumeId != null ->
                            viewModel.requestVolumeChange(checkNotNull(state.previousVolumeId))
                        onBookStart != null && !isContentLoading -> viewModel.currentPosition()?.let(onBookStart)
                        else -> boundaryMessage = startMessage
                    }
                }
            },
            hasNextBook = onBookEnd != null,
            onNext = {
                if (publicationSynced) {
                    when {
                        state.readingMode == MangaReadingMode.PageTurn && state.spreadIndex + 1 < state.spreads.size ->
                            viewModel.nextSpread()?.let(onPositionChanged)
                        state.nextVolumeId != null ->
                            viewModel.requestVolumeChange(checkNotNull(state.nextVolumeId))
                        onBookEnd != null && !isContentLoading -> viewModel.endPosition()?.let(onBookEnd)
                        else -> boundaryMessage = endMessage
                    }
                }
            },
            onSpreadChange = { index ->
                if (publicationSynced) {
                    viewModel.goToSpread(index)?.let(onPositionChanged)
                }
            },
            onViewportWidthChange = { viewportWidthDp ->
                onReaderOptionsChanged(
                    viewModel.setViewportWidth(viewportWidthDp),
                    viewModel.currentPosition(),
                )
            },
            onSettingsVisibilityChange = viewModel::showSettings,
            onVolumesVisibilityChange = viewModel::showVolumes,
            onSelectEntry = {
                viewModel.showVolumes(false)
                onSelectEntry(it)
            },
            onSelectSeriesBook = {
                viewModel.showVolumes(false)
                onSelectSeriesBook(it)
            },
            onSelectVolume = {
                viewModel.showVolumes(false)
                onNavigateToVolume(it, viewModel.readerRequestOptions())
            },
            onAppearanceChange = onAppearanceChange,
            onSettingsScopeChange = onSettingsScopeChange,
            onConfirmSettingsScopeChange = onConfirmSettingsScopeChange,
            onCancelSettingsScopeChange = onCancelSettingsScopeChange,
            onResetSettings = onResetSettings,
            onImageLongPress = { imageActionPageIndex = it },
            translationState = translationState,
            onOpenTranslationTask = onOpenTranslationTask,
            onCompleteTranslationFlight = onCompleteTranslationFlight,
            isContentLoading = isContentLoading,
            contentError = contentError,
            onRetryContent = onRetryContent,
            keepChromeVisible = keepChromeVisible,
            onChromeVisibilityChanged = onChromeVisibilityChanged,
            onRetryPage = onRetryPage,
            modifier = modifier,
        )
    }

    MangaVolumeDialog(
        state = state,
        onDismiss = viewModel::dismissVolumeChange,
        onConfirm = {
            viewModel.confirmVolumeChange()?.let { onNavigateToVolume(it, viewModel.readerRequestOptions()) }
        },
    )
    imageActionPageIndex?.let { pageIndex ->
        MangaImageActionSheet(
            pageIndex = pageIndex,
            imageBytes = pageImages[pageIndex],
            menuSettings = selectionMenu,
            translationSettings = translationSettings,
            onTranslate = onTranslateImage,
            onDismiss = { imageActionPageIndex = null },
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
private fun MangaReaderScreen(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    pageProgress: Map<Int, MangaPageLoadProgress>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    boundaryMessage: String?,
    editorAppearance: MangaReaderAppearanceSettings,
    settingsScope: ReaderSettingsScope,
    shelfSettingsAvailable: Boolean,
    scopeChangePending: Boolean,
    onBack: () -> Unit,
    hasPreviousBook: Boolean,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    hasNextBook: Boolean,
    onSpreadChange: (Int) -> Unit,
    onViewportWidthChange: (Float) -> Unit,
    onSettingsVisibilityChange: (Boolean) -> Unit,
    onVolumesVisibilityChange: (Boolean) -> Unit,
    onSelectVolume: (String) -> Unit,
    onSelectSeriesBook: (String) -> Unit,
    onSelectEntry: (app.koyomi.shared.reader.ReaderEntry) -> Unit,
    onAppearanceChange: (
        MangaAppearanceSettingKey,
        MangaReaderAppearanceSettings,
    ) -> Unit,
    onSettingsScopeChange: (ReaderSettingsScope) -> Unit,
    onConfirmSettingsScopeChange: () -> Unit,
    onCancelSettingsScopeChange: () -> Unit,
    onResetSettings: () -> Unit,
    onImageLongPress: (Int) -> Unit,
    translationState: ReaderTranslationUiState,
    onOpenTranslationTask: (String) -> Unit,
    onCompleteTranslationFlight: (String) -> Unit,
    isContentLoading: Boolean,
    contentError: String?,
    onRetryContent: () -> Unit,
    keepChromeVisible: Boolean,
    onChromeVisibilityChanged: (Boolean) -> Unit,
    onRetryPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val chromeState = rememberReaderChromeState(
        holdVisible = state.isVolumesOpen || state.isSettingsOpen,
    )
    val chromeVisible = keepChromeVisible || chromeState.isVisible
    LaunchedEffect(isContentLoading) {
        if (isContentLoading) chromeState.hide()
    }
    LaunchedEffect(chromeVisible) {
        onChromeVisibilityChanged(chromeVisible)
    }
    val focusRequester = remember { FocusRequester() }
    var containerOriginInWindow by remember { mutableStateOf(Offset.Zero) }
    LaunchedEffect(Unit) { focusRequester.requestFocus() }
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .onGloballyPositioned { containerOriginInWindow = it.positionInWindow() }
            .background(state.backgroundColor.composeColor())
            .focusRequester(focusRequester)
            .focusable()
            .onPreviewKeyEvent { event ->
                if (
                    isContentLoading ||
                    contentError != null ||
                    event.type != KeyEventType.KeyDown ||
                    state.readingMode != MangaReadingMode.PageTurn
                ) {
                    return@onPreviewKeyEvent false
                }
                val next = event.key == Key.PageDown ||
                    event.key == Key.Spacebar ||
                    if (state.readingDirection ==
                        app.koyomi.shared.reader.MangaReadingDirection.RightToLeft
                    ) {
                        event.key == Key.DirectionLeft
                    } else {
                        event.key == Key.DirectionRight
                    }
                val previous = event.key == Key.PageUp ||
                    if (state.readingDirection ==
                        app.koyomi.shared.reader.MangaReadingDirection.RightToLeft
                    ) {
                        event.key == Key.DirectionRight
                    } else {
                        event.key == Key.DirectionLeft
                    }
                if (next || previous) {
                    chromeState.activity()
                    if (next) onNext() else onPrevious()
                }
                next || previous
            },
    ) {
        val tablet = maxWidth >= 768.dp
        LaunchedEffect(maxWidth) { onViewportWidthChange(maxWidth.value) }

        if (state.spreads.isNotEmpty()) {
            if (state.readingMode == MangaReadingMode.PageTurn) {
                key(state.bookId, state.contentRevision, state.selectedVolumeId) {
                    MangaPageTurnContent(
                        state = state,
                        pageImages = pageImages,
                        pageProgress = pageProgress,
                        loadingPageIndexes = loadingPageIndexes,
                        pageErrors = pageErrors,
                        onPrevious = onPrevious,
                        onNext = onNext,
                        onRetryPage = onRetryPage,
                        onImageLongPress = onImageLongPress,
                        onToggleReaderUi = chromeState::toggle,
                        onReaderActivity = chromeState::activity,
                        readerUiVisible = chromeVisible,
                        modifier = Modifier.fillMaxSize(),
                    )
                }
            } else {
                MangaScrollContent(
                    hasPreviousBook = hasPreviousBook,
                    hasNextBook = hasNextBook,
                    state = state,
                    pageImages = pageImages,
                    pageProgress = pageProgress,
                    loadingPageIndexes = loadingPageIndexes,
                    pageErrors = pageErrors,
                    onSpreadChange = onSpreadChange,
                    onRetryPage = onRetryPage,
                    onImageLongPress = onImageLongPress,
                    onPrevious = onPrevious,
                    onNext = onNext,
                    onToggleReaderUi = chromeState::toggle,
                    onReaderActivity = chromeState::activity,
                    tablet = tablet,
                    modifier = Modifier.fillMaxSize(),
                )
            }

            MangaReaderChrome(
                state = state,
                visible = chromeVisible,
                tablet = tablet,
                onBack = onBack,
                onSpreadChange = onSpreadChange,
                onOpenVolumes = { onVolumesVisibilityChange(true) },
                onOpenSettings = { onSettingsVisibilityChange(true) },
                onActivity = chromeState::activity,
            )
            boundaryMessage?.let {
                ReaderBoundaryToast(
                    message = it,
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .navigationBarsPadding()
                        .padding(bottom = 104.dp),
                )
            }
        }

        ReaderContentStateSurface(
            isLoading = isContentLoading,
            error = contentError,
            backgroundColor = state.backgroundColor.composeColor(),
            onRetry = onRetryContent,
            modifier = Modifier.fillMaxSize(),
        )
        ReaderTranslationOverlay(
            state = translationState,
            tablet = tablet,
            chromeVisible = chromeVisible,
            containerOriginInRoot = containerOriginInWindow,
            onOpenTask = onOpenTranslationTask,
            onCompleteFlight = onCompleteTranslationFlight,
        )
    }

    if (state.isVolumesOpen) {
        val directory = app.koyomi.shared.reader.readerDirectory(
            state.volumes, state.selectedVolumeId, state.position?.anchorIndex ?: 0,
        )
        val hasChapters = directory.hasChapters
        val hasSeriesVolumes = state.series.size > 1
        val drawerVolumes = if (hasSeriesVolumes) {
            state.series
        } else if (state.volumes.size > 1) {
            state.volumes.map { volume ->
                ReaderSeriesVolumeItem(
                    id = volume.id,
                    title = volume.title,
                    coverThumbnail = volume.coverThumbnail,
                    volumeNumber = volume.volumeNumber,
                    volumeSubtitle = volume.volumeSubtitle,
                    pageCount = volume.pageCount,
                    isActive = volume.id == state.selectedVolumeId,
                )
            }
        } else {
            emptyList()
        }
        ReaderContentDrawer(
            title = stringResource(if (!hasChapters && drawerVolumes.size > 1) R.string.reader_volumes else R.string.reader_contents),
            itemPluralLabel = stringResource(R.string.reader_chapters_lowercase),
            items = if (hasChapters) directory.chapterItems else emptyList(),
            selectedId = directory.selectedId,
            hasToc = hasChapters,
            volumes = drawerVolumes,
            onSelect = { id ->
                directory.targets[id]?.let(onSelectEntry)
            },
            onSelectVolume = { id ->
                if (hasSeriesVolumes) onSelectSeriesBook(id) else onSelectVolume(id)
            },
            onDismiss = { onVolumesVisibilityChange(false) },
        )
    }
    if (state.isSettingsOpen) {
        MangaSettingsSheet(
            settings = editorAppearance,
            scope = settingsScope,
            shelfAvailable = shelfSettingsAvailable,
            resolvedDoublePage =
                editorAppearance.pageLayoutMode.resolve(state.viewportWidthDp) ==
                    app.koyomi.shared.reader.MangaResolvedPageLayout.Double,
            scopeChangePending = scopeChangePending,
            onDismiss = { onSettingsVisibilityChange(false) },
            onUpdate = onAppearanceChange,
            onScopeChange = onSettingsScopeChange,
            onConfirmScopeChange = onConfirmSettingsScopeChange,
            onCancelScopeChange = onCancelSettingsScopeChange,
            onReset = onResetSettings,
        )
    }
}

private fun MangaBackgroundColor.composeColor() = when (this) {
    MangaBackgroundColor.White -> KoyomiColors.SurfaceMangaWhite
    MangaBackgroundColor.Gray -> KoyomiColors.SurfaceMangaGray
    MangaBackgroundColor.Black -> KoyomiColors.SurfaceMangaBlack
}
