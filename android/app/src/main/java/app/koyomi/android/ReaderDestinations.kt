package app.koyomi.android

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.MutableTransitionState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.reader.epub.EpubPreloadedPublication
import app.koyomi.feature.reader.epub.EpubPublication
import app.koyomi.feature.reader.epub.EpubReaderRoute
import app.koyomi.feature.reader.manga.MangaPublication
import app.koyomi.feature.reader.manga.MangaReaderRoute
import app.koyomi.feature.settings.MenuSettingsUiState
import app.koyomi.feature.settings.ReaderShelfOption
import app.koyomi.feature.settings.ReadingSettingsUiState
import app.koyomi.feature.settings.SettingsScreen
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaTranslationTarget
import app.koyomi.shared.reader.ReaderTranslationRequest
import app.koyomi.shared.reader.TranslationSettingsStatus

@Composable
internal fun EpubReaderDestination(
    state: AppUiState,
    viewModel: KoyomiAppViewModel,
    onChromeVisibilityChanged: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val reader = state.reader.epubReader
    if (reader == null) {
        ReaderLoadingState(
            loading = state.reader.isLoading,
            error = state.reader.error,
            onRetry = viewModel.readerActions::retry,
            onBack = viewModel::goBack,
            modifier = modifier,
        )
        return
    }

    val seriesActions = readerSeriesBoundaryActions(state, viewModel.readerSeries)
    ReaderEntryAnimation(
        manga = false,
        animate = !state.isStartupResumedReader,
        modifier = modifier,
    ) {
        EpubReaderRoute(
            onBack = viewModel::closeReader,
            onBookStart = seriesActions.onBookStart,
            onBookEnd = seriesActions.onBookEnd,
            publication = EpubPublication(
                bookId = reader.bookId,
                title = reader.title,
                author = reader.author,
                chapters = reader.chapters.map { it.toReaderContentItem() },
                selectedChapterId = reader.selectedChapterId,
                chapterTitle = reader.selectedChapterTitle,
                contentRevision = reader.contentRevision,
                paragraphs = reader.chapterParagraphs,
                bookStylesheet = reader.bookStylesheet,
                restoredPosition = state.reader.restoredPosition,
                navigationTarget = state.reader.request
                    ?.takeIf { it.contentId == reader.selectedChapterId }
                    ?.epubNavigationTarget,
                restoreToken = state.reader.positionRestoreToken,
                series = reader.series.map { it.toReaderSeriesVolumeItem(reader.bookId) },
                hasImplicitChaptersOnly = reader.navigation?.isEmpty() == true &&
                    reader.chapters.size <= 1,
            ),
            preloadedPublications = state.reader.preloadedEpubReaders.map { preloaded ->
                EpubPreloadedPublication(
                    bookId = preloaded.bookId,
                    selectedChapterId = preloaded.selectedChapterId,
                    chapterTitle = preloaded.selectedChapterTitle,
                    contentRevision = preloaded.contentRevision,
                    paragraphs = preloaded.chapterParagraphs,
                    bookStylesheet = preloaded.bookStylesheet,
                )
            },
            appearance = state.readerPreferences.epub.effectiveSettings,
            editorAppearance = state.readerPreferences.epub.editorSettings,
            settingsScope = state.readerPreferences.epub.scope,
            shelfSettingsAvailable = state.readerPreferences.shelfId != null,
            scopeChangePending =
                state.readerPreferences.pendingScopeChange?.bookType == CatalogBookType.Epub,
            onAppearanceChange = viewModel.readerActions::updateEpubSettings,
            onSettingsScopeChange = { scope ->
                viewModel.readerActions.requestSettingsScope(CatalogBookType.Epub, scope)
            },
            onConfirmSettingsScopeChange = viewModel.readerActions::confirmSettingsScope,
            onCancelSettingsScopeChange = viewModel.readerActions::cancelSettingsScope,
            onResetSettings = viewModel.readerActions::resetEpubSettings,
            selectionMenu = state.readerPreferences.selectionMenu,
            translationSettings = state.readerPreferences.translationSettings,
            translationState = state.readerPreferences.translation,
            onTranslate = { selectedText, origin ->
                viewModel.readerActions.translate(
                    request = ReaderTranslationRequest(
                        bookId = reader.bookId,
                        selectedText = selectedText,
                    ),
                    origin = origin,
                )
            },
            onOpenTranslationTask = viewModel.readerActions::openTranslationTask,
            onCancelTranslationTask = viewModel.readerActions::cancelTranslationTask,
            onRetryTranslationTask = viewModel.readerActions::retryTranslationTask,
            onTranslationModelChange = viewModel.readerActions::changeTranslationModel,
            onCloseTranslation = viewModel.readerActions::closeTranslation,
            onCompleteTranslationFlight = viewModel.readerActions::completeTranslationFlight,
            onChromeVisibilityChanged = onChromeVisibilityChanged,
            onPositionChanged = viewModel.readerActions::updateProgress,
            entries = reader.navigation.orEmpty().map { it.toReaderEntry() },
            onSelectEntry = viewModel.readerActions::navigateToEntry,
            onSelectSeriesBook = viewModel::switchReaderSeriesBook,
            onNavigateToChapter = viewModel.readerActions::navigateToChapter,
            onNavigationTargetConsumed = viewModel.readerActions::consumeEpubNavigationTarget,
            isContentLoading = state.reader.isLoading,
            contentError = state.reader.error,
            onRetryContent = viewModel.readerActions::retry,
            loadResource = viewModel.readerActions::loadResource,
            modifier = Modifier.fillMaxSize(),
        )
    }
}

@Composable
internal fun MangaReaderDestination(
    state: AppUiState,
    viewModel: KoyomiAppViewModel,
    onChromeVisibilityChanged: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val reader = state.reader.mangaReader
    if (reader == null) {
        ReaderLoadingState(
            loading = state.reader.isLoading,
            error = state.reader.error,
            onRetry = viewModel.readerActions::retry,
            onBack = viewModel::goBack,
            modifier = modifier,
        )
        return
    }

    val seriesActions = readerSeriesBoundaryActions(state, viewModel.readerSeries)
    ReaderEntryAnimation(
        manga = true,
        animate = !state.isStartupResumedReader,
        modifier = modifier,
    ) {
        MangaReaderRoute(
            onBack = viewModel::closeReader,
            onBookStart = seriesActions.onBookStart,
            onBookEnd = seriesActions.onBookEnd,
            publication = MangaPublication(
                bookId = reader.bookId,
                title = reader.title,
                author = reader.author,
                contentRevision = reader.contentRevision,
                pages = reader.pages.map { page ->
                    MangaPage(
                        index = page.index,
                        label = "${reader.selectedVolumeTitle} · ${page.index + 1}",
                        aspectRatio = page.width.toFloat() / page.height,
                        sourcePageIndexes = page.sourcePageIndexes,
                        pixelWidth = page.width,
                        pixelHeight = page.height,
                    )
                },
                volumes = reader.volumes.map { it.toReaderContentItem() },
                selectedVolumeId = reader.selectedVolumeId,
                selectedVolumeTitle = reader.selectedVolumeTitle,
                isEntryJump = state.reader.request?.entry != null,
                restoredPosition = state.reader.restoredPosition,
                restoreToken = state.reader.positionRestoreToken,
                series = reader.series.map { it.toReaderSeriesVolumeItem(reader.bookId) },
            ),
            appearance = state.readerPreferences.manga.effectiveSettings,
            editorAppearance = state.readerPreferences.manga.editorSettings,
            settingsScope = state.readerPreferences.manga.scope,
            shelfSettingsAvailable = state.readerPreferences.shelfId != null,
            scopeChangePending =
                state.readerPreferences.pendingScopeChange?.bookType == CatalogBookType.Manga,
            onAppearanceChange = viewModel.readerActions::updateMangaSettings,
            onSettingsScopeChange = { scope ->
                viewModel.readerActions.requestSettingsScope(CatalogBookType.Manga, scope)
            },
            onConfirmSettingsScopeChange = viewModel.readerActions::confirmSettingsScope,
            onCancelSettingsScopeChange = viewModel.readerActions::cancelSettingsScope,
            onResetSettings = viewModel.readerActions::resetMangaSettings,
            onSelectEntry = viewModel.readerActions::navigateToEntry,
            onSelectSeriesBook = viewModel::switchReaderSeriesBook,
            onNavigateToVolume = viewModel.readerActions::navigateToVolume,
            selectionMenu = state.readerPreferences.selectionMenu,
            translationSettings = state.readerPreferences.translationSettings,
            translationState = state.readerPreferences.translation,
            onTranslateImage = { pageIndex, origin ->
                val options = checkNotNull(state.reader.request?.mangaOptions)
                viewModel.readerActions.translate(
                    request = ReaderTranslationRequest(
                        bookId = reader.bookId,
                        mangaImage = MangaTranslationTarget(
                            doublePageIncludesCover = options.includeCoverInDoublePage,
                            pageIndex = pageIndex,
                            pageLayout = options.pageLayout,
                            pageTurnDirection = options.readingDirection,
                            volumeId = reader.selectedVolumeId,
                        ),
                        selectedText = "",
                    ),
                    origin = origin,
                )
            },
            onOpenTranslationTask = viewModel.readerActions::openTranslationTask,
            onCancelTranslationTask = viewModel.readerActions::cancelTranslationTask,
            onRetryTranslationTask = viewModel.readerActions::retryTranslationTask,
            onTranslationModelChange = viewModel.readerActions::changeTranslationModel,
            onCloseTranslation = viewModel.readerActions::closeTranslation,
            onCompleteTranslationFlight = viewModel.readerActions::completeTranslationFlight,
            onChromeVisibilityChanged = onChromeVisibilityChanged,
            pageImages = state.reader.mangaPageImages,
            pageProgress = state.reader.mangaPageProgress,
            loadingPageIndexes = state.reader.loadingMangaPageIndexes,
            pageErrors = state.reader.mangaPageErrors,
            cacheSettings = state.reader.cacheSettings,
            onRequestPage = viewModel.readerActions::loadMangaPage,
            onCacheWindowChange = viewModel.readerActions::updateMangaCacheWindow,
            onRetryPage = viewModel.readerActions::retryMangaPage,
            onPositionChanged = viewModel.readerActions::updateProgress,
            onReaderOptionsChanged = viewModel.readerActions::updateMangaOptions,
            isContentLoading = state.reader.isLoading,
            contentError = state.reader.error,
            onRetryContent = viewModel.readerActions::retry,
            modifier = Modifier.fillMaxSize(),
        )
    }
}

@Composable
private fun ReaderEntryAnimation(
    manga: Boolean,
    animate: Boolean = true,
    modifier: Modifier,
    content: @Composable () -> Unit,
) {
    if (!animate) {
        Box(modifier = modifier.fillMaxSize()) {
            content()
        }
        return
    }
    val visible = remember {
        MutableTransitionState(false).apply { targetState = true }
    }
    AnimatedVisibility(
        visibleState = visible,
        modifier = modifier.fillMaxSize(),
        enter = if (manga) {
            slideInVertically(
                initialOffsetY = { it },
                animationSpec = spring(
                    dampingRatio = 0.78f,
                    stiffness = 200f,
                ),
            ) + fadeIn()
        } else {
            fadeIn(tween(150))
        },
        exit = if (manga) {
            slideOutVertically(
                targetOffsetY = { it },
                animationSpec = spring(
                    dampingRatio = 0.78f,
                    stiffness = 200f,
                ),
            ) + fadeOut()
        } else {
            fadeOut(tween(150))
        },
    ) {
        content()
    }
}

@Composable
internal fun SettingsDestination(
    state: AppUiState,
    navigation: KoyomiAppNavigation,
    viewModel: KoyomiAppViewModel,
    modifier: Modifier = Modifier,
) {
    SettingsScreen(
        state = state.settings.copy(
            reading = ReadingSettingsUiState(
                epubSettings = state.readerPreferences.epub.editorSettings,
                mangaSettings = state.readerPreferences.manga.editorSettings,
                epubScope = state.readerPreferences.epub.scope,
                mangaScope = state.readerPreferences.manga.scope,
                shelves = state.catalog.shelves.map {
                    ReaderShelfOption(it.id, it.title)
                },
                selectedShelfId = state.readerPreferences.shelfId,
                epubScopeChangePending =
                    state.readerPreferences.pendingScopeChange?.bookType == CatalogBookType.Epub,
                mangaScopeChangePending =
                    state.readerPreferences.pendingScopeChange?.bookType == CatalogBookType.Manga,
            ),
            menu = MenuSettingsUiState(
                settings = state.readerPreferences.selectionMenu,
                translationAvailable =
                    state.readerPreferences.translationSettings.isConfiguredForReader(),
            ),
        ),
        navigation = navigation,
        onAction = viewModel::updateSettings,
        modifier = modifier,
    )
}

private fun TranslationSettingsStatus?.isConfiguredForReader(): Boolean =
    this?.isConfigured == true

@Composable
private fun ReaderLoadingState(
    loading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (loading) {
                CircularProgressIndicator()
            } else {
                Text(error ?: stringResource(R.string.koyomi_publication_open_failed))
                androidx.compose.material3.Button(onClick = onRetry) {
                    Text(stringResource(R.string.koyomi_retry))
                }
                androidx.compose.material3.OutlinedButton(onClick = onBack) {
                    Text(stringResource(R.string.koyomi_back_to_book))
                }
            }
        }
    }
}
