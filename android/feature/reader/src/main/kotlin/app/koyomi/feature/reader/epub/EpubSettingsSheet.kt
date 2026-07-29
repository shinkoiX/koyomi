package app.koyomi.feature.reader.epub

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderNumericSetting
import app.koyomi.feature.reader.ReaderAnimatedBottomSheet
import app.koyomi.feature.reader.ReaderScopeChangeDialog
import app.koyomi.feature.reader.ReaderSheetMotion
import app.koyomi.feature.reader.ReaderSettingChips
import app.koyomi.feature.reader.ReaderSettingsHeader
import app.koyomi.feature.reader.ReaderIcons
import app.koyomi.feature.reader.ReaderSettingsResetButton
import app.koyomi.feature.reader.ReaderSettingsScopeSelector
import app.koyomi.feature.reader.ReaderSettingsSectionTitle
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.ReaderSettingsScope

@Composable
fun EpubSettingsSheet(
    settings: EpubReaderAppearanceSettings,
    scope: ReaderSettingsScope,
    shelfAvailable: Boolean,
    includeBookScope: Boolean = true,
    scopeChangePending: Boolean,
    onDismiss: () -> Unit,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
    onScopeChange: (ReaderSettingsScope) -> Unit,
    onConfirmScopeChange: () -> Unit,
    onCancelScopeChange: () -> Unit,
    onReset: () -> Unit,
) {
    ReaderAnimatedBottomSheet(
        onDismiss = onDismiss,
        motion = ReaderSheetMotion.Spring,
    ) { requestDismiss ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 320.dp)
                .fillMaxHeight(0.45f)
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(24.dp),
        ) {
            ReaderSettingsHeader(
                title = stringResource(R.string.reader_reading_settings),
                onClose = requestDismiss,
            )
            ReaderSettingsScopeSelector(
                selected = scope,
                shelfAvailable = shelfAvailable,
                includeBook = includeBookScope,
                onSelect = onScopeChange,
            )
            EpubTypographySettings(settings, onUpdate)
            EpubSpacingSettings(settings, onUpdate)
            ReaderSettingChips(
                title = stringResource(R.string.reader_writing_direction),
                values = EpubReadingDirection.entries,
                selected = settings.readingDirection,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        EpubAppearanceSettingKey.ReadingDirection,
                        settings.copy(readingDirection = it),
                    )
                },
            )
            ReaderSettingChips(
                title = stringResource(R.string.reader_reading_mode),
                values = EpubReadingMode.entries,
                selected = settings.readingMode,
                label = { it.localizedName() },
                onSelect = {
                    onUpdate(
                        EpubAppearanceSettingKey.ReadingMode,
                        settings.copy(readingMode = it),
                    )
                },
            )
            EpubMarginSettings(settings, onUpdate)
            ReaderSettingsResetButton(onReset)
        }
    }

    if (scopeChangePending) {
        ReaderScopeChangeDialog(
            onConfirm = onConfirmScopeChange,
            onCancel = onCancelScopeChange,
        )
    }
}

@Composable
private fun EpubMarginSettings(
    settings: EpubReaderAppearanceSettings,
    onUpdate: (EpubAppearanceSettingKey, EpubReaderAppearanceSettings) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        ReaderSettingsSectionTitle(stringResource(R.string.reader_margins))
        when {
        settings.readingMode == EpubReadingMode.PageTurn -> {
            val key = if (settings.readingDirection == EpubReadingDirection.Horizontal) {
                EpubAppearanceSettingKey.HorizontalPageTurnMargins
            } else {
                EpubAppearanceSettingKey.VerticalPageTurnMargins
            }
            val margins = if (settings.readingDirection == EpubReadingDirection.Horizontal) {
                settings.horizontalPageTurnMargins
            } else {
                settings.verticalPageTurnMargins
            }
            fun update(next: app.koyomi.shared.reader.ReaderPageTurnMargins) {
                onUpdate(
                    key,
                    if (key == EpubAppearanceSettingKey.HorizontalPageTurnMargins) {
                        settings.copy(horizontalPageTurnMargins = next)
                    } else {
                        settings.copy(verticalPageTurnMargins = next)
                    },
                )
            }
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_top),
                value = margins.top,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            top = it,
                            bottom = if (margins.verticalLocked) it else margins.bottom,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_bottom),
                value = margins.bottom,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            bottom = it,
                            top = if (margins.verticalLocked) it else margins.top,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_vertical_margins),
                checked = margins.verticalLocked,
                onChange = { update(margins.copy(verticalLocked = it)) },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_left),
                value = margins.left,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            left = it,
                            right = if (margins.horizontalLocked) it else margins.right,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_right),
                value = margins.right,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            right = it,
                            left = if (margins.horizontalLocked) it else margins.left,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_horizontal_margins),
                checked = margins.horizontalLocked,
                onChange = { update(margins.copy(horizontalLocked = it)) },
            )
        }
        settings.readingDirection == EpubReadingDirection.Horizontal -> {
            val margins = settings.horizontalScrollMargins
            fun update(next: app.koyomi.shared.reader.ReaderHorizontalScrollMargins) {
                onUpdate(
                    EpubAppearanceSettingKey.HorizontalScrollMargins,
                    settings.copy(horizontalScrollMargins = next),
                )
            }
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_left),
                value = margins.left,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            left = it,
                            right = if (margins.locked) it else margins.right,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_right),
                value = margins.right,
                min = 0f,
                max = 8f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            right = it,
                            left = if (margins.locked) it else margins.left,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_horizontal_margins),
                checked = margins.locked,
                onChange = { update(margins.copy(locked = it)) },
            )
        }
        else -> {
            val margins = settings.verticalScrollMargins
            fun update(next: app.koyomi.shared.reader.ReaderVerticalScrollMargins) {
                onUpdate(
                    EpubAppearanceSettingKey.VerticalScrollMargins,
                    settings.copy(verticalScrollMargins = next),
                )
            }
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_top),
                value = margins.top,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            top = it,
                            bottom = if (margins.locked) it else margins.bottom,
                        ),
                    )
                },
            )
            ReaderNumericSetting(
                title = stringResource(R.string.reader_margin_bottom),
                value = margins.bottom,
                min = 0f,
                max = 10f,
                step = 0.25f,
                suffix = " rem",
                onChange = {
                    update(
                        margins.copy(
                            bottom = it,
                            top = if (margins.locked) it else margins.top,
                        ),
                    )
                },
            )
            ReaderMarginLock(
                label = stringResource(R.string.reader_lock_vertical_margins),
                checked = margins.locked,
                onChange = { update(margins.copy(locked = it)) },
            )
        }
        }
    }
}

@Composable
private fun ReaderMarginLock(
    label: String,
    checked: Boolean,
    onChange: (Boolean) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.End,
    ) {
        Surface(
            modifier = Modifier
                .size(36.dp)
                .clickable { onChange(!checked) },
            color = if (checked) KoyomiColors.AccentSoft else KoyomiColors.SurfaceMuted,
            shape = CircleShape,
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector = if (checked) ReaderIcons.Lock else ReaderIcons.LockOpen,
                    contentDescription = label,
                    tint = if (checked) KoyomiColors.Accent else KoyomiColors.FgSecondary,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

@Composable
private fun EpubReadingDirection.localizedName(): String = when (this) {
    EpubReadingDirection.Horizontal -> stringResource(R.string.reader_horizontal)
    EpubReadingDirection.Vertical -> stringResource(R.string.reader_vertical)
}

@Composable
private fun EpubReadingMode.localizedName(): String = when (this) {
    EpubReadingMode.Scroll -> stringResource(R.string.reader_scroll)
    EpubReadingMode.PageTurn -> stringResource(R.string.reader_page_turn)
}
