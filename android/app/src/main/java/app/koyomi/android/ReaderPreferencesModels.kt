package app.koyomi.android

import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubBookAppearanceOverride
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaBookAppearanceOverride
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.TranslationSettingsStatus

internal data class LoadedPreferences(
    val globalEpub: EpubReaderAppearanceSettings,
    val shelfEpub: EpubReaderAppearanceSettings?,
    val globalManga: MangaReaderAppearanceSettings,
    val shelfManga: MangaReaderAppearanceSettings?,
    val selectionMenu: ReaderSelectionMenuSettings,
    val translationSettings: TranslationSettingsStatus,
)

internal fun EpubBookAppearanceOverride.without(
    key: EpubAppearanceSettingKey,
): EpubBookAppearanceOverride? =
    copy(keys = keys - key).takeIf { it.keys.isNotEmpty() }

internal fun MangaBookAppearanceOverride.without(
    key: MangaAppearanceSettingKey,
): MangaBookAppearanceOverride? =
    copy(keys = keys - key).takeIf { it.keys.isNotEmpty() }

internal fun effectiveScope(
    hasBookOverride: Boolean,
    hasShelfSettings: Boolean,
): ReaderSettingsScope = when {
    hasBookOverride -> ReaderSettingsScope.Book
    hasShelfSettings -> ReaderSettingsScope.Shelf
    else -> ReaderSettingsScope.Global
}
