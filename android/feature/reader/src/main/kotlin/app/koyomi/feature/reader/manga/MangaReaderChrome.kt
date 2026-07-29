package app.koyomi.feature.reader.manga

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CollectionsBookmark
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderProgressPill
import app.koyomi.feature.reader.ReaderResponsiveChrome
import app.koyomi.shared.reader.MangaReadingDirection

@Composable
internal fun MangaReaderChrome(
    state: MangaReaderUiState,
    visible: Boolean,
    tablet: Boolean,
    onBack: () -> Unit,
    onSpreadChange: (Int) -> Unit,
    onOpenVolumes: () -> Unit,
    onOpenSettings: () -> Unit,
    isFullscreen: Boolean,
    onToggleFullscreen: () -> Unit,
    onActivity: () -> Unit,
) {
    Box(Modifier.fillMaxSize()) {
        ReaderResponsiveChrome(
            visible = visible,
            tablet = tablet,
            title = state.title,
            contentTitle = state.selectedVolumeTitle,
            contentsIcon = Icons.Outlined.CollectionsBookmark,
            contentsDescription = stringResource(R.string.reader_volumes),
            isFullscreen = isFullscreen,
            onBack = onBack,
            onOpenContents = onOpenVolumes,
            onOpenSettings = onOpenSettings,
            onToggleFullscreen = onToggleFullscreen,
            onActivity = onActivity,
            modifier = Modifier.fillMaxSize(),
        )
        ReaderProgressPill(
            visible = visible,
            currentIndex = state.spreadIndex,
            count = state.spreads.size,
            reversed = state.readingDirection == MangaReadingDirection.RightToLeft,
            onIndexChange = onSpreadChange,
            onActivity = onActivity,
            modifier = Modifier.align(Alignment.BottomCenter),
        )
    }
}
