package app.koyomi.feature.reader

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material3.FilterChip
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.shared.reader.ReaderSettingsScope
import java.util.Locale
import kotlin.math.round

@Composable
internal fun ReaderSettingsHeader(
    title: String,
    onReset: () -> Unit,
    onClose: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.titleLarge,
        )
        TextButton(onClick = onReset) {
            Text(stringResource(R.string.reader_default))
        }
        IconButton(onClick = onClose) {
            Icon(
                Icons.Outlined.Close,
                contentDescription = stringResource(R.string.reader_close),
            )
        }
    }
}

@Composable
internal fun ReaderSettingsScopeSelector(
    selected: ReaderSettingsScope,
    shelfAvailable: Boolean,
    includeBook: Boolean,
    onSelect: (ReaderSettingsScope) -> Unit,
) {
    val scopes = buildList {
        if (includeBook) add(ReaderSettingsScope.Book)
        if (shelfAvailable) add(ReaderSettingsScope.Shelf)
        add(ReaderSettingsScope.Global)
    }
    ReaderSettingChips(
        title = stringResource(R.string.reader_settings_scope),
        values = scopes,
        selected = selected,
        label = { it.localizedName() },
        onSelect = onSelect,
    )
}

@Composable
internal fun <T> ReaderSettingChips(
    title: String,
    values: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        ReaderSettingsSectionTitle(title)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            values.chunked(2).forEach { rowValues ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    rowValues.forEach { value ->
                        FilterChip(
                            selected = selected == value,
                            onClick = { onSelect(value) },
                            label = { Text(label(value)) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (rowValues.size == 1) {
                        Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
internal fun ReaderNumericSetting(
    title: String,
    value: Float,
    min: Float,
    max: Float,
    step: Float,
    suffix: String,
    onChange: (Float) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            modifier = Modifier.weight(1f),
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.bodyMedium,
        )
        IconButton(
            onClick = { onChange(stepValue(value, -step, min, max)) },
            enabled = value > min,
            modifier = Modifier.size(36.dp),
        ) {
            Icon(Icons.Outlined.Remove, contentDescription = null)
        }
        Text(
            text = "${formatSettingNumber(value)}$suffix",
            color = KoyomiColors.FgPrimary,
            style = MaterialTheme.typography.labelLarge,
        )
        IconButton(
            onClick = { onChange(stepValue(value, step, min, max)) },
            enabled = value < max,
            modifier = Modifier.size(36.dp),
        ) {
            Icon(Icons.Outlined.Add, contentDescription = null)
        }
    }
}

@Composable
internal fun ReaderSettingsSectionTitle(title: String) {
    Text(
        text = title,
        color = KoyomiColors.FgTertiary,
        style = MaterialTheme.typography.labelMedium,
    )
}

@Composable
internal fun ReaderSwitchSetting(
    title: String,
    enabled: Boolean,
    onChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            modifier = Modifier.weight(1f),
            color = KoyomiColors.FgSecondary,
            style = MaterialTheme.typography.bodyMedium,
        )
        Switch(
            checked = enabled,
            onCheckedChange = onChange,
        )
    }
}

@Composable
internal fun ReaderScopeChangeDialog(
    onConfirm: () -> Unit,
    onCancel: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onCancel,
        title = { Text(stringResource(R.string.reader_scope_change_title)) },
        text = { Text(stringResource(R.string.reader_scope_change_message)) },
        confirmButton = {
            TextButton(onClick = onConfirm) {
                Text(stringResource(R.string.reader_continue))
            }
        },
        dismissButton = {
            TextButton(onClick = onCancel) {
                Text(stringResource(R.string.reader_cancel))
            }
        },
    )
}

@Composable
private fun ReaderSettingsScope.localizedName(): String = when (this) {
    ReaderSettingsScope.Book -> stringResource(R.string.reader_this_book)
    ReaderSettingsScope.Shelf -> stringResource(R.string.reader_current_shelf)
    ReaderSettingsScope.Global -> stringResource(R.string.reader_global)
}

private fun stepValue(value: Float, delta: Float, min: Float, max: Float): Float =
    (round((value + delta) * 100f) / 100f).coerceIn(min, max)

private fun formatSettingNumber(value: Float): String =
    if (value % 1f == 0f) {
        value.toInt().toString()
    } else {
        String.format(Locale.US, "%.2f", value).trimEnd('0').trimEnd('.')
    }
