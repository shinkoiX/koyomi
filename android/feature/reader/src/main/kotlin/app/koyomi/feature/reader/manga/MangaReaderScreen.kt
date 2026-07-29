package app.koyomi.feature.reader.manga

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.togetherWith
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.rememberTransformableState
import androidx.compose.foundation.gestures.transformable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiDurations
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiReaderTextTheme
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.MangaSpread
import app.koyomi.shared.reader.ReaderPosition

@Composable
fun MangaReaderRoute(
    onBack: () -> Unit,
    publication: MangaPublication? = null,
    pageImages: Map<Int, ByteArray> = emptyMap(),
    loadingPageIndexes: Set<Int> = emptySet(),
    pageErrors: Map<Int, String> = emptyMap(),
    onRequestPage: (Int) -> Unit = {},
    onRetryPage: (Int) -> Unit = {},
    onPositionChanged: (ReaderPosition) -> Unit = {},
    onReaderOptionsChanged: (MangaReaderRequestOptions, ReaderPosition?) -> Unit = { _, _ -> },
    modifier: Modifier = Modifier,
    viewModel: MangaReaderViewModel = viewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(publication) { viewModel.setPublication(publication) }
    LaunchedEffect(
        state.spreadIndex,
        state.spreads,
        pageImages.keys,
        loadingPageIndexes,
        pageErrors.keys,
    ) {
        state.spreads.getOrNull(state.spreadIndex)?.pages
            ?.map { it.index }
            ?.filterNot { pageIndex ->
                pageIndex in pageImages ||
                    pageIndex in loadingPageIndexes ||
                    pageIndex in pageErrors
            }
            ?.forEach(onRequestPage)
    }

    KoyomiReaderTextTheme {
        MangaReaderScreen(
            state = state,
            pageImages = pageImages,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            onBack = onBack,
            onPrevious = {
                viewModel.previousSpread()?.let(onPositionChanged)
            },
            onNext = {
                viewModel.nextSpread()?.let(onPositionChanged)
            },
            onSpreadChange = { index ->
                viewModel.goToSpread(index)?.let(onPositionChanged)
            },
            onViewportWidthChange = { viewportWidthDp ->
                onReaderOptionsChanged(
                    viewModel.setViewportWidth(viewportWidthDp),
                    viewModel.currentPosition(),
                )
            },
            onSettingsVisibilityChange = viewModel::showSettings,
            onReadingModeChange = viewModel::setReadingMode,
            onPageLayoutChange = { pageLayout ->
                onReaderOptionsChanged(
                    viewModel.setPageLayout(pageLayout),
                    viewModel.currentPosition(),
                )
            },
            onReadingDirectionChange = { direction ->
                onReaderOptionsChanged(
                    viewModel.setReadingDirection(direction),
                    viewModel.currentPosition(),
                )
            },
            onIncludeCoverChange = { include ->
                onReaderOptionsChanged(
                    viewModel.setIncludeCoverInDoublePage(include),
                    viewModel.currentPosition(),
                )
            },
            onRetryPage = onRetryPage,
            modifier = modifier,
        )
    }
}

@Composable
private fun MangaReaderScreen(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onBack: () -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onSpreadChange: (Int) -> Unit,
    onViewportWidthChange: (Float) -> Unit,
    onSettingsVisibilityChange: (Boolean) -> Unit,
    onReadingModeChange: (MangaReadingMode) -> Unit,
    onPageLayoutChange: (MangaPageLayout) -> Unit,
    onReadingDirectionChange: (MangaReadingDirection) -> Unit,
    onIncludeCoverChange: (Boolean) -> Unit,
    onRetryPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .background(KoyomiColors.SurfaceMangaBlack),
    ) {
        LaunchedEffect(maxWidth) { onViewportWidthChange(maxWidth.value) }

        if (state.spreads.isNotEmpty()) {
            if (state.readingMode == MangaReadingMode.PageTurn) {
                MangaPageTurnContent(
                    state = state,
                    pageImages = pageImages,
                    loadingPageIndexes = loadingPageIndexes,
                    pageErrors = pageErrors,
                    onPrevious = onPrevious,
                    onNext = onNext,
                    onRetryPage = onRetryPage,
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                MangaScrollContent(
                    state = state,
                    pageImages = pageImages,
                    loadingPageIndexes = loadingPageIndexes,
                    pageErrors = pageErrors,
                    onSpreadChange = onSpreadChange,
                    onRetryPage = onRetryPage,
                    modifier = Modifier.fillMaxSize(),
                )
            }

            MangaReaderChrome(
                state = state,
                onBack = onBack,
                onPrevious = onPrevious,
                onNext = onNext,
                onOpenSettings = { onSettingsVisibilityChange(true) },
            )
        }
    }

    if (state.isSettingsOpen) {
        MangaSettingsSheet(
            state = state,
            onDismiss = { onSettingsVisibilityChange(false) },
            onReadingModeChange = onReadingModeChange,
            onPageLayoutChange = onPageLayoutChange,
            onReadingDirectionChange = onReadingDirectionChange,
            onIncludeCoverChange = onIncludeCoverChange,
        )
    }
}

@Composable
private fun MangaPageTurnContent(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onRetryPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    AnimatedContent(
        targetState = state.spreadIndex,
        modifier = modifier,
        transitionSpec = {
            fadeIn(tween(KoyomiDurations.Fast.toInt())) togetherWith
                fadeOut(tween(KoyomiDurations.Fast.toInt()))
        },
        label = "Manga spread transition",
    ) { spreadIndex ->
        MangaZoomableSpread(
            spread = state.spreads[spreadIndex],
            direction = state.readingDirection,
            pageImages = pageImages,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            onPrevious = onPrevious,
            onNext = onNext,
            onRetryPage = onRetryPage,
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 14.dp, vertical = 72.dp),
        )
    }
}

@Composable
private fun MangaZoomableSpread(
    spread: MangaSpread,
    direction: MangaReadingDirection,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onRetryPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    var scale by remember(spread) { mutableFloatStateOf(1f) }
    var translation by remember(spread) { mutableStateOf(Offset.Zero) }
    var horizontalDrag by remember { mutableFloatStateOf(0f) }
    val transformState = rememberTransformableState { zoomChange, panChange, _ ->
        scale = (scale * zoomChange).coerceIn(1f, 4f)
        translation = if (scale > 1f) translation + panChange else Offset.Zero
    }

    Box(
        modifier = modifier
            .pointerInput(direction, scale) {
                detectTapGestures(
                    onDoubleTap = {
                        scale = 1f
                        translation = Offset.Zero
                    },
                    onTap = { position ->
                        if (scale > 1.01f) return@detectTapGestures
                        val tapIsLeft = position.x < size.width / 3f
                        val tapIsRight = position.x > size.width * 2f / 3f
                        when {
                            tapIsLeft && direction == MangaReadingDirection.RightToLeft -> onNext()
                            tapIsLeft -> onPrevious()
                            tapIsRight && direction == MangaReadingDirection.RightToLeft -> onPrevious()
                            tapIsRight -> onNext()
                        }
                    },
                )
            }
            .transformable(transformState)
            .then(
                if (scale <= 1.01f) {
                    Modifier.pointerInput(direction) {
                        detectHorizontalDragGestures(
                            onDragStart = { horizontalDrag = 0f },
                            onHorizontalDrag = { _, dragAmount ->
                                horizontalDrag += dragAmount
                            },
                            onDragEnd = {
                                if (kotlin.math.abs(horizontalDrag) > 72.dp.toPx()) {
                                    val movedRight = horizontalDrag > 0f
                                    val isNext = if (direction == MangaReadingDirection.RightToLeft) {
                                        movedRight
                                    } else {
                                        !movedRight
                                    }
                                    if (isNext) onNext() else onPrevious()
                                }
                                horizontalDrag = 0f
                            }
                        )
                    }
                } else {
                    Modifier
                },
            ),
        contentAlignment = Alignment.Center,
    ) {
        MangaSpreadArtwork(
            spread = spread,
            pageImages = pageImages,
            loadingPageIndexes = loadingPageIndexes,
            pageErrors = pageErrors,
            onRetryPage = onRetryPage,
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                    translationX = translation.x
                    translationY = translation.y
                },
        )
        Surface(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(top = 52.dp),
            color = KoyomiColors.FgPrimary.copy(alpha = 0.82f),
            shape = RoundedCornerShape(KoyomiRadii.Pill),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(
                    onClick = {
                        scale = (scale - 0.5f).coerceAtLeast(1f)
                        if (scale == 1f) translation = Offset.Zero
                    },
                    enabled = scale > 1f,
                    modifier = Modifier
                        .size(36.dp)
                        .semantics { contentDescription = "Zoom out" },
                ) {
                    Text(
                        text = "−",
                        color = KoyomiColors.Surface,
                        style = MaterialTheme.typography.titleMedium,
                    )
                }
                Text(
                    text = "${(scale * 100).toInt()}%",
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                    color = KoyomiColors.Surface,
                    style = MaterialTheme.typography.labelSmall,
                )
                IconButton(
                    onClick = { scale = (scale + 0.5f).coerceAtMost(4f) },
                    modifier = Modifier
                        .size(36.dp)
                        .semantics { contentDescription = "Zoom in" },
                ) {
                    Text(
                        text = "+",
                        color = KoyomiColors.Surface,
                        style = MaterialTheme.typography.titleMedium,
                    )
                }
            }
        }
    }
}

@Composable
private fun MangaScrollContent(
    state: MangaReaderUiState,
    pageImages: Map<Int, ByteArray>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onSpreadChange: (Int) -> Unit,
    onRetryPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val listState = rememberLazyListState()
    LaunchedEffect(state.spreadIndex) {
        if (listState.firstVisibleItemIndex != state.spreadIndex) {
            listState.animateScrollToItem(state.spreadIndex)
        }
    }
    LaunchedEffect(listState.firstVisibleItemIndex) {
        onSpreadChange(listState.firstVisibleItemIndex)
    }

    LazyColumn(
        modifier = modifier,
        state = listState,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items(
            count = state.spreads.size,
            key = { index -> state.spreads[index].pages.first().index },
        ) { index ->
            MangaSpreadArtwork(
                spread = state.spreads[index],
                pageImages = pageImages,
                loadingPageIndexes = loadingPageIndexes,
                pageErrors = pageErrors,
                onRetryPage = onRetryPage,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp)
                    .fillParentMaxHeight(0.88f),
            )
        }
    }
}

@Composable
private fun MangaReaderChrome(
    state: MangaReaderUiState,
    onBack: () -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding(),
            color = KoyomiColors.Overlay.copy(alpha = 0.72f),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                IconButton(onClick = onBack) {
                    Icon(
                        Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = "Back",
                        tint = KoyomiColors.Surface,
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = state.title,
                        color = KoyomiColors.Surface,
                        style = MaterialTheme.typography.titleSmall,
                    )
                    Text(
                        text = "${state.pageLayout.name} · ${state.readingDirection.name}",
                        color = KoyomiColors.SurfaceMangaGray,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
                IconButton(onClick = onOpenSettings) {
                    Icon(
                        Icons.Outlined.Settings,
                        contentDescription = "Reader settings",
                        tint = KoyomiColors.Surface,
                    )
                }
            }
        }
        Surface(
            modifier = Modifier
                .align(Alignment.CenterHorizontally)
                .navigationBarsPadding()
                .padding(bottom = 12.dp),
            color = KoyomiColors.Overlay.copy(alpha = 0.72f),
            shape = RoundedCornerShape(KoyomiRadii.Pill),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(
                    onClick = onPrevious,
                    enabled = state.spreadIndex > 0,
                ) {
                    Icon(
                        Icons.AutoMirrored.Outlined.KeyboardArrowLeft,
                        contentDescription = "Previous spread",
                        tint = KoyomiColors.Surface,
                    )
                }
                Text(
                    text = "${state.spreadIndex + 1} / ${state.spreads.size} · ${state.pageCount} pages",
                    color = KoyomiColors.Surface,
                    style = MaterialTheme.typography.labelMedium,
                )
                IconButton(
                    onClick = onNext,
                    enabled = state.spreadIndex + 1 < state.spreads.size,
                ) {
                    Icon(
                        Icons.AutoMirrored.Outlined.KeyboardArrowRight,
                        contentDescription = "Next spread",
                        tint = KoyomiColors.Surface,
                    )
                }
            }
        }
    }
}
