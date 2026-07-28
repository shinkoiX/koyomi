package app.koyomi.feature.reader.manga

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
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
            Text("Manga risk controls", style = MaterialTheme.typography.titleLarge)
            MangaSettingChips(
                title = "Reading mode",
                values = MangaReadingMode.entries,
                selected = state.readingMode,
                label = { it.displayName },
                onSelect = onReadingModeChange,
            )
            MangaSettingChips(
                title = "Page layout",
                values = MangaPageLayout.entries,
                selected = state.pageLayout,
                label = { it.displayName },
                onSelect = onPageLayoutChange,
            )
            MangaSettingChips(
                title = "Direction",
                values = MangaReadingDirection.entries,
                selected = state.readingDirection,
                label = { it.displayName },
                onSelect = onReadingDirectionChange,
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Pair the cover")
                    Text(
                        text = "Off keeps the cover as its own spread.",
                        color = KoyomiColors.FgTertiary,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                Switch(
                    checked = state.includeCoverInDoublePage,
                    onCheckedChange = onIncludeCoverChange,
                )
            }
            HorizontalDivider(color = KoyomiColors.BorderSubtle)
            Button(
                onClick = onToggleStressPublication,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text(
                    if (state.isStressPublication) {
                        "Restore 24-page publication"
                    } else {
                        "Load 500-page stress publication"
                    },
                )
            }
            Text(
                text = "Pinch to zoom · drag while zoomed · tap or swipe to turn pages",
                color = KoyomiColors.FgTertiary,
                style = MaterialTheme.typography.labelSmall,
            )
            Spacer(Modifier.size(12.dp))
        }
    }
}

@Composable
private fun <T> MangaSettingChips(
    title: String,
    values: List<T>,
    selected: T,
    label: (T) -> String,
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

private val MangaReadingMode.displayName: String
    get() = when (this) {
        MangaReadingMode.Scroll -> "Scroll"
        MangaReadingMode.PageTurn -> "Page turn"
    }

private val MangaPageLayout.displayName: String
    get() = when (this) {
        MangaPageLayout.Adaptive -> "Adaptive"
        MangaPageLayout.Original -> "Original"
        MangaPageLayout.Single -> "Single"
        MangaPageLayout.Double -> "Double"
    }

private val MangaReadingDirection.displayName: String
    get() = when (this) {
        MangaReadingDirection.RightToLeft -> "Right to left"
        MangaReadingDirection.LeftToRight -> "Left to right"
    }
