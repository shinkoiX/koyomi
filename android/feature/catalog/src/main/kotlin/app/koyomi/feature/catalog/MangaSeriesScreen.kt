package app.koyomi.feature.catalog

import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import app.koyomi.core.designsystem.KoyomiAppNavigation
import app.koyomi.core.designsystem.KoyomiAppShell

@Composable
fun MangaSeriesScreen(
    shelfName: String,
    collection: CatalogCollection,
    volumes: List<CatalogChapter>,
    isLoading: Boolean,
    error: String?,
    isMutationPending: Boolean,
    navigation: KoyomiAppNavigation,
    onBack: () -> Unit,
    onRetry: () -> Unit,
    onSelectVolume: (String) -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    val gridState = rememberLazyGridState()
    val animationsEnabled = !gridState.isScrollInProgress
    val backdrop = rememberVolumeMenuBackdrop(CatalogBookType.Manga)
    val count = if (isLoading || error != null) collection.bookCount else volumes.size
    val subtitle = stringResource(
        R.string.catalog_series_subtitle, shelfName,
        pluralStringResource(R.plurals.catalog_volume_count, count, count),
    )
    KoyomiAppShell(navigation = navigation, modifier = modifier.captureVolumeMenuBackdrop(backdrop)) {
        CompositionLocalProvider(LocalVolumeMenuBackdrop provides backdrop) {
            CatalogGrid(collection.title, subtitle, onBack, gridState) {
                if (isLoading || error != null) {
                    item(span = { GridItemSpan(maxLineSpan) }) {
                        BookContentStatus(isManga = true, error = error, onRetry = onRetry)
                    }
                } else {
                    itemsIndexed(volumes, key = { _, volume -> volume.id }) { index, volume ->
                        CatalogGridEntrance(index, animationsEnabled) {
                            MangaVolumeCard(
                                volume = volume,
                                seriesTitle = collection.title,
                                volumes = volumes,
                                isMutationPending = isMutationPending,
                                onSelect = onSelectVolume,
                                onSetCompleted = onSetCompleted,
                            )
                        }
                    }
                }
            }
        }
    }
}
