package app.koyomi.feature.reader

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.ArrowDropDown
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Remove
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.shared.reader.ReaderSettingsScope
import java.util.Locale
import kotlin.math.round

@Composable
internal fun ReaderSettingsHeader(
    title: String,
    onClose: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            modifier = Modifier.weight(1f),
            color = KoyomiColors.FgPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold,
        )
        IconButton(onClick = onClose) {
            Icon(
                Icons.Outlined.Close,
                contentDescription = stringResource(R.string.reader_close),
                tint = KoyomiColors.FgTertiary,
                modifier = Modifier.size(20.dp),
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
    ReaderDropdownSetting(
        title = stringResource(R.string.reader_settings_scope),
        values = scopes,
        selected = selected,
        label = { it.localizedName() },
        onSelect = onSelect,
    )
}

@Composable
internal fun <T> ReaderDropdownSetting(
    title: String,
    values: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember { mutableStateOf(false) }
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = KoyomiColors.SurfaceMuted,
        shape = RoundedCornerShape(12.dp),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = title,
                modifier = Modifier.weight(1f),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
            Box {
                Surface(
                    modifier = Modifier
                        .width(160.dp)
                        .clickable { expanded = true },
                    color = KoyomiColors.Surface,
                    shape = RoundedCornerShape(10.dp),
                    shadowElevation = 1.dp,
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = label(selected),
                            modifier = Modifier.weight(1f),
                            color = KoyomiColors.FgPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                        )
                        Icon(
                            imageVector = Icons.Outlined.ArrowDropDown,
                            contentDescription = null,
                            tint = KoyomiColors.FgTertiary,
                        )
                    }
                }
                DropdownMenu(
                    expanded = expanded,
                    onDismissRequest = { expanded = false },
                    containerColor = KoyomiColors.Surface,
                ) {
                    values.forEach { value ->
                        DropdownMenuItem(
                            text = {
                                Text(
                                    text = label(value),
                                    fontWeight = FontWeight.SemiBold,
                                )
                            },
                            onClick = {
                                expanded = false
                                onSelect(value)
                            },
                        )
                    }
                }
            }
        }
    }
}

@Composable
internal fun <T> ReaderSettingChips(
    title: String,
    values: List<T>,
    selected: T,
    label: @Composable (T) -> String,
    onSelect: (T) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        ReaderSettingsSectionTitle(title)
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            values.chunked(2).forEach { rowValues ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    rowValues.forEach { value ->
                        val isSelected = selected == value
                        Surface(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { onSelect(value) },
                            color = if (isSelected) {
                                KoyomiColors.AccentSoft
                            } else {
                                KoyomiColors.SurfaceMuted
                            },
                            shape = RoundedCornerShape(12.dp),
                            border = if (isSelected) {
                                BorderStroke(1.dp, KoyomiColors.Accent)
                            } else {
                                null
                            },
                        ) {
                            Text(
                                text = label(value),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(12.dp),
                                color = if (isSelected) {
                                    KoyomiColors.Accent
                                } else {
                                    KoyomiColors.FgSecondary
                                },
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                            )
                        }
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
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = KoyomiColors.SurfaceMuted,
        shape = RoundedCornerShape(12.dp),
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = title,
                modifier = Modifier.weight(1f),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
            ReaderStepButton(
                increase = false,
                enabled = value > min,
                onClick = { onChange(stepValue(value, -step, min, max)) },
            )
            Text(
                text = "${formatSettingNumber(value)}$suffix",
                modifier = Modifier.width(56.dp),
                color = KoyomiColors.FgPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            )
            ReaderStepButton(
                increase = true,
                enabled = value < max,
                onClick = { onChange(stepValue(value, step, min, max)) },
            )
        }
    }
}

@Composable
internal fun ReaderSettingsSectionTitle(title: String) {
    Text(
        text = title.uppercase(Locale.ROOT),
        color = KoyomiColors.FgSecondary,
        fontSize = 14.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 1.sp,
    )
}

@Composable
internal fun ReaderSwitchSetting(
    title: String,
    enabled: Boolean,
    onChange: (Boolean) -> Unit,
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onChange(!enabled) },
        color = KoyomiColors.SurfaceMuted,
        shape = RoundedCornerShape(12.dp),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = title,
                modifier = Modifier.weight(1f),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
            Box(
                modifier = Modifier
                    .size(width = 48.dp, height = 24.dp)
                    .background(
                        if (enabled) KoyomiColors.Accent else KoyomiColors.BorderStrong,
                        CircleShape,
                    ),
            ) {
                Box(
                    modifier = Modifier
                        .align(if (enabled) Alignment.CenterEnd else Alignment.CenterStart)
                        .offset(x = if (enabled) (-4).dp else 4.dp)
                        .size(16.dp)
                        .shadow(1.dp, CircleShape)
                        .background(KoyomiColors.Surface, CircleShape),
                )
            }
        }
    }
}

@Composable
internal fun <T> ReaderColorSetting(
    title: String,
    values: List<T>,
    selected: T,
    color: (T) -> Color,
    description: @Composable (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = KoyomiColors.SurfaceMuted,
        shape = RoundedCornerShape(12.dp),
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = title,
                modifier = Modifier.weight(1f),
                color = KoyomiColors.FgSecondary,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                values.forEach { value ->
                    val isSelected = value == selected
                    val valueDescription = description(value)
                    Surface(
                        modifier = Modifier
                            .size(28.dp)
                            .semantics { contentDescription = valueDescription }
                            .clickable { onSelect(value) },
                        color = color(value),
                        shape = CircleShape,
                        border = BorderStroke(
                            width = if (isSelected) 2.dp else 1.dp,
                            color = if (isSelected) {
                                KoyomiColors.Accent
                            } else {
                                KoyomiColors.BorderSubtle
                            },
                        ),
                    ) {}
                }
            }
        }
    }
}

@Composable
internal fun ReaderSettingsResetButton(onReset: () -> Unit) {
    Surface(
        modifier = Modifier.clickable(onClick = onReset),
        color = KoyomiColors.SurfaceMuted,
        shape = CircleShape,
    ) {
        Text(
            text = stringResource(R.string.reader_default),
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
            color = KoyomiColors.FgSecondary,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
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
private fun ReaderStepButton(
    increase: Boolean,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    Surface(
        modifier = Modifier
            .size(32.dp)
            .clickable(enabled = enabled, onClick = onClick),
        color = KoyomiColors.Surface,
        contentColor = KoyomiColors.FgSecondary.copy(alpha = if (enabled) 1f else 0.4f),
        shape = CircleShape,
        shadowElevation = 1.dp,
    ) {
        Icon(
            imageVector = if (increase) Icons.Outlined.Add else Icons.Outlined.Remove,
            contentDescription = null,
            modifier = Modifier.padding(7.dp),
        )
    }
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
