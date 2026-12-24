package app.koyomi.feature.reader.manga

import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import app.koyomi.core.designsystem.KoyomiReadingDialog
import app.koyomi.core.designsystem.volumeLabel
import app.koyomi.feature.reader.R

@Composable
internal fun MangaVolumeDialog(
    state: MangaReaderUiState,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    val id = state.pendingVolumeId ?: return
    val target = state.volumes.first { it.id == id }
    val next = id == state.nextVolumeId
    val label = target.volumeNumber?.let { number ->
        listOfNotNull(volumeLabel(number), target.volumeSubtitle).joinToString(" · ")
    } ?: target.title
    KoyomiReadingDialog(
        question = stringResource(
            if (next) R.string.reader_confirm_next_volume else R.string.reader_confirm_previous_volume,
        ),
        title = state.title,
        detail = label,
        confirmLabel = stringResource(if (next) R.string.reader_next_volume else R.string.reader_previous_volume),
        onDismiss = onDismiss,
        onConfirm = onConfirm,
    )
}
