package app.koyomi.feature.reader.manga

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode

@Composable
@OptIn(ExperimentalMaterial3Api::class)
internal fun MangaSettingsSheet(
    state: MangaReaderUiState,
    onDismiss: () -> Unit,
    onReadingModeChange: (MangaReadingMode) -> Unit,
    onPageLayoutChange: (MangaPageLayout) -> Unit,
    onReadingDirectionChange: (MangaReadingDirection) -> Unit,
    onIncludeCoverChange: (Boolean) -> Unit,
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
                stringResource(R.string.reader_manga_reading_settings),
                style = MaterialTheme.typography.titleLarge,
            )
            MangaSettingChips(
                title = stringResource(R.string.reader_reading_mode),
                values = MangaReadingMode.entries,
                selected = state.readingMode,
                label = { it.localizedName() },
                onSelect = onReadingModeChange,
            )
            MangaSettingChips(
                title = stringResource(R.string.reader_page_layout),
                values = MangaPageLayout.entries,
                selected = state.pageLayout,
                label = { it.localizedName() },
                onSelect = onPageLayoutChange,
            )
            MangaSettingChips(
                title = stringResource(R.string.reader_direction),
                values = MangaReadingDirection.entries,
                selected = state.readingDirection,
                label = { it.localizedName() },
                onSelect = onReadingDirectionChange,
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(stringResource(R.string.reader_pair_cover))
                    Text(
                        text = stringResource(R.string.reader_pair_cover_description),
                        color = KoyomiColors.FgTertiary,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                Switch(
                    checked = state.includeCoverInDoublePage,
                    onCheckedChange = onIncludeCoverChange,
                )
            }
        }
    }
}

@Composable
private fun <T> MangaSettingChips(
    title: String,
    values: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            text = title,
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.labelMedium,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            values.forEach { value ->
                FilterChip(
                    selected = value == selected,
                    onClick = { onSelect(value) },
                    label = { Text(label(value)) },
                )
            }
        }
    }
}

@Composable
private fun MangaReadingMode.localizedName(): String =
    when (this) {
        MangaReadingMode.Scroll -> stringResource(R.string.reader_scroll)
        MangaReadingMode.PageTurn -> stringResource(R.string.reader_page_turn)
    }

@Composable
private fun MangaPageLayout.localizedName(): String =
    when (this) {
        MangaPageLayout.Adaptive -> stringResource(R.string.reader_adaptive)
        MangaPageLayout.Original -> stringResource(R.string.reader_original)
        MangaPageLayout.Single -> stringResource(R.string.reader_single)
        MangaPageLayout.Double -> stringResource(R.string.reader_double)
    }

@Composable
private fun MangaReadingDirection.localizedName(): String =
    when (this) {
        MangaReadingDirection.RightToLeft -> stringResource(R.string.reader_right_to_left)
        MangaReadingDirection.LeftToRight -> stringResource(R.string.reader_left_to_right)
    }
