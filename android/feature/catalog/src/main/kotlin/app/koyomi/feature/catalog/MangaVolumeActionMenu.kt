package app.koyomi.feature.catalog

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.DoneAll
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import app.koyomi.core.designsystem.KoyomiActionMenu
import app.koyomi.core.designsystem.KoyomiMenuDivider
import app.koyomi.core.designsystem.KoyomiMenuItem

@Composable
internal fun MangaVolumeActionMenu(
    volume: CatalogChapter,
    volumes: List<CatalogChapter>,
    expanded: Boolean,
    isMutationPending: Boolean,
    onDismiss: () -> Unit,
    onSetCompleted: (String, Boolean, Boolean) -> Unit,
) {
    KoyomiActionMenu(expanded = expanded, onDismissRequest = onDismiss) {
        val batch = volumeBatch(volumes, volume.id)
        KoyomiMenuItem(
            label = if (volume.isCompleted) {
                stringResource(R.string.catalog_mark_volume_unread)
            } else {
                stringResource(R.string.catalog_mark_volume_read)
            },
            icon = if (volume.isCompleted) {
                Icons.Outlined.RadioButtonUnchecked
            } else {
                Icons.Outlined.Check
            },
            enabled = !isMutationPending,
            onClick = {
                onDismiss()
                onSetCompleted(volume.id, !volume.isCompleted, false)
            },
        )
        if (batch != null) {
            KoyomiMenuDivider()
            KoyomiMenuItem(
                label = batch.range?.let { stringResource(R.string.catalog_mark_range_read, it) }
                    ?: stringResource(R.string.catalog_mark_count_read, batch.count),
                icon = Icons.Outlined.DoneAll,
                enabled = !isMutationPending && batch.canMark,
                onClick = {
                    onDismiss()
                    onSetCompleted(volume.id, true, true)
                },
            )
        }
        if (batch?.canClear == true) {
            KoyomiMenuDivider()
            KoyomiMenuItem(
                label = batch.range?.let { stringResource(R.string.catalog_mark_range_unread, it) }
                    ?: stringResource(R.string.catalog_mark_count_unread, batch.count),
                icon = Icons.Outlined.RadioButtonUnchecked,
                enabled = !isMutationPending,
                onClick = {
                    onDismiss()
                    onSetCompleted(volume.id, false, true)
                },
            )
        }
    }
}
