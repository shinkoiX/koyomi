package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.reader.EpubBookAppearanceOverride
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaBookAppearanceOverride
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.TranslationSettingsStatus
import app.koyomi.shared.reader.applyTo
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import app.koyomi.shared.reader.readerSelectionMenuDefaults

data class EpubPreferencesState(
    val globalSettings: EpubReaderAppearanceSettings = epubReaderAppearanceDefaults,
    val shelfSettings: EpubReaderAppearanceSettings? = null,
    val bookOverride: EpubBookAppearanceOverride? = null,
    val scope: ReaderSettingsScope = ReaderSettingsScope.Global,
) {
    val effectiveSettings: EpubReaderAppearanceSettings
        get() = bookOverride?.applyTo(shelfSettings ?: globalSettings)
            ?: shelfSettings
            ?: globalSettings

    val editorSettings: EpubReaderAppearanceSettings
        get() = when (scope) {
            ReaderSettingsScope.Book -> effectiveSettings
            ReaderSettingsScope.Shelf -> shelfSettings ?: globalSettings
            ReaderSettingsScope.Global -> globalSettings
        }
}

data class MangaPreferencesState(
    val globalSettings: MangaReaderAppearanceSettings = mangaReaderAppearanceDefaults,
    val shelfSettings: MangaReaderAppearanceSettings? = null,
    val bookOverride: MangaBookAppearanceOverride? = null,
    val scope: ReaderSettingsScope = ReaderSettingsScope.Global,
) {
    val effectiveSettings: MangaReaderAppearanceSettings
        get() = bookOverride?.applyTo(shelfSettings ?: globalSettings)
            ?: shelfSettings
            ?: globalSettings

    val editorSettings: MangaReaderAppearanceSettings
        get() = when (scope) {
            ReaderSettingsScope.Book -> effectiveSettings
            ReaderSettingsScope.Shelf -> shelfSettings ?: globalSettings
            ReaderSettingsScope.Global -> globalSettings
        }
}

data class ReaderScopeChangeRequest(
    val bookType: CatalogBookType,
    val targetScope: ReaderSettingsScope,
    val clearsBookOverride: Boolean,
    val clearsShelfSettings: Boolean,
)

data class ReaderTranslationUiState(
    val isOpen: Boolean = false,
    val isStreaming: Boolean = false,
    val selectedModel: String = "",
    val text: String = "",
    val thinkingText: String = "",
    val startedAtMillis: Long? = null,
    val elapsedMillis: Long? = null,
    val error: String? = null,
)

data class ReaderPreferencesUiState(
    val bookId: String? = null,
    val shelfId: String? = null,
    val epub: EpubPreferencesState = EpubPreferencesState(),
    val manga: MangaPreferencesState = MangaPreferencesState(),
    val selectionMenu: ReaderSelectionMenuSettings = readerSelectionMenuDefaults,
    val translationSettings: TranslationSettingsStatus? = null,
    val translation: ReaderTranslationUiState = ReaderTranslationUiState(),
    val pendingScopeChange: ReaderScopeChangeRequest? = null,
    val isLoading: Boolean = false,
    val error: String? = null,
)
