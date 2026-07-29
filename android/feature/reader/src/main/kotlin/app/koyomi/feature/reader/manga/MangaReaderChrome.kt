package app.koyomi.feature.reader.manga

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.CollectionsBookmark
import androidx.compose.material.icons.outlined.Fullscreen
import androidx.compose.material.icons.outlined.FullscreenExit
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderProgressControl
import app.koyomi.shared.reader.MangaReadingDirection

@Composable
internal fun MangaReaderChrome(
    state: MangaReaderUiState,
    onBack: () -> Unit,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onSpreadChange: (Int) -> Unit,
    onOpenVolumes: () -> Unit,
    onOpenSettings: () -> Unit,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
) {
    Column(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        MangaTopBar(
            state = state,
            onBack = onBack,
            onOpenVolumes = onOpenVolumes,
            onOpenSettings = onOpenSettings,
            isFullscreen = isFullscreen,
            onToggleFullscreen = onToggleFullscreen,
        )
        MangaProgressBar(
            state = state,
            onPrevious = onPrevious,
            onNext = onNext,
            onSpreadChange = onSpreadChange,
        )
    }
}

@Composable
private fun MangaTopBar(
    state: MangaReaderUiState,
    onBack: () -> Unit,
    onOpenVolumes: () -> Unit,
    onOpenSettings: () -> Unit,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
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
                    contentDescription = stringResource(R.string.reader_back),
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
                    text = state.selectedVolumeTitle,
                    color = KoyomiColors.SurfaceMangaGray,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            IconButton(onClick = onOpenVolumes) {
                Icon(
                    Icons.Outlined.CollectionsBookmark,
                    contentDescription = stringResource(R.string.reader_volumes),
                    tint = KoyomiColors.Surface,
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
                    tint = KoyomiColors.Surface,
                )
            }
            IconButton(onClick = onOpenSettings) {
                Icon(
                    Icons.Outlined.Settings,
                    contentDescription = stringResource(R.string.reader_reading_settings),
                    tint = KoyomiColors.Surface,
                )
            }
        }
    }
}

@Composable
private fun MangaProgressBar(
    state: MangaReaderUiState,
    onPrevious: () -> Unit,
    onNext: () -> Unit,
    onSpreadChange: (Int) -> Unit,
) {
    Surface(
        modifier = Modifier
            .navigationBarsPadding()
            .padding(bottom = 24.dp),
        color = KoyomiColors.Overlay.copy(alpha = 0.72f),
        shape = RoundedCornerShape(KoyomiRadii.Pill),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = onPrevious) {
                Icon(
                    Icons.AutoMirrored.Outlined.KeyboardArrowLeft,
                    contentDescription = stringResource(R.string.reader_previous_page),
                    tint = KoyomiColors.Surface,
                )
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                ReaderProgressControl(
                    currentIndex = state.spreadIndex,
                    count = state.spreads.size,
                    reversed = state.readingDirection ==
                        MangaReadingDirection.RightToLeft,
                    onIndexChange = onSpreadChange,
                    modifier = Modifier.width(220.dp),
                )
                Text(
                    text = stringResource(
                        R.string.reader_page_progress,
                        state.spreadIndex + 1,
                        state.spreads.size,
                        ((state.spreadIndex + 1f) / state.spreads.size * 100).toInt(),
                    ),
                    color = KoyomiColors.Surface,
                    style = MaterialTheme.typography.labelSmall,
                )
            }
            IconButton(onClick = onNext) {
                Icon(
                    Icons.AutoMirrored.Outlined.KeyboardArrowRight,
                    contentDescription = stringResource(R.string.reader_next_page),
                    tint = KoyomiColors.Surface,
                )
            }
        }
    }
}
