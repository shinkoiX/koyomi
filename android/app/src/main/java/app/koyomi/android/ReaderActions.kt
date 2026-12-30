package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.feature.settings.ReaderSettingsKind
import app.koyomi.feature.settings.SettingsAction
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.ReaderPosition
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.ReaderTranslationRequest

internal class ReaderActions(
    private val content: ReaderContentCoordinator,
    private val preferences: ReaderPreferencesCoordinator,
    private val readerState: () -> ReaderContentUiState,
) {
    fun retry() = content.retry()

    fun loadMangaPage(index: Int) = content.loadMangaPage(index)

    fun retryMangaPage(index: Int) = content.retryMangaPage(index)

    suspend fun loadResource(path: String): ByteArray =
        content.loadEpubResource(path)

    fun updateMangaCacheWindow(pageIndexes: Set<Int>) =
        content.updateMangaCacheWindow(pageIndexes)

    fun refreshCacheSettings() = content.refreshCacheSettings()

    fun refreshProgress() = content.refreshProgress()

    fun acceptRemoteProgress() = content.acceptRemoteProgress()

    fun keepLocalProgress() = content.keepLocalProgress()

    fun updateProgress(position: ReaderPosition) = content.updateProgress(position)

    fun updateMangaOptions(
        options: MangaReaderRequestOptions,
        position: ReaderPosition?,
    ) = content.updateMangaOptions(options, position)

    fun navigateToChapter(chapterId: String, target: EpubNavigationTarget) {
        val request = readerState().request ?: return
        if (request.bookType != CatalogBookType.Epub) return
        content.open(
            bookId = request.bookId,
            bookType = CatalogBookType.Epub,
            contentId = chapterId,
            epubNavigationTarget = target,
        )
    }

    fun navigateToEntry(entry: app.koyomi.shared.reader.ReaderEntry) {
        val request = readerState().request ?: return
        content.open(
            bookId = request.bookId,
            bookType = request.bookType,
            contentId = entry.chapterId,
            mangaOptions = request.mangaOptions,
            entry = app.koyomi.feature.catalog.CatalogEntry(entry.chapterId, entry.title, entry.index, entry.side),
        )
    }

    fun navigateToVolume(
        volumeId: String,
        options: MangaReaderRequestOptions,
    ) {
        val request = readerState().request ?: return
        if (request.bookType != CatalogBookType.Manga) return
        content.open(
            bookId = request.bookId,
            bookType = CatalogBookType.Manga,
            contentId = volumeId,
            mangaOptions = options,
        )
    }

    fun consumeEpubNavigationTarget() = content.consumeEpubNavigationTarget()

    fun flushProgress() = content.flushProgress()

    fun updateEpubSettings(
        key: EpubAppearanceSettingKey,
        settings: EpubReaderAppearanceSettings,
    ) = preferences.updateEpub(key, settings)

    fun updateMangaSettings(
        key: MangaAppearanceSettingKey,
        settings: MangaReaderAppearanceSettings,
    ) = preferences.updateManga(key, settings)

    fun requestSettingsScope(
        bookType: CatalogBookType,
        scope: ReaderSettingsScope,
    ) = preferences.requestScope(bookType, scope)

    fun confirmSettingsScope() = preferences.confirmScopeChange()

    fun cancelSettingsScope() = preferences.cancelScopeChange()

    fun resetEpubSettings() = preferences.resetEpub()

    fun resetMangaSettings() = preferences.resetManga()

    fun updateSelectionMenu(settings: ReaderSelectionMenuSettings) =
        preferences.updateSelectionMenu(settings)

    fun translate(
        request: ReaderTranslationRequest,
        origin: ReaderTranslationOriginPoint? = null,
    ) = preferences.translate(request, origin)

    fun openTranslationTask(taskId: String) = preferences.openTranslationTask(taskId)

    fun cancelTranslationTask(taskId: String) = preferences.cancelTranslationTask(taskId)

    fun retryTranslationTask(taskId: String) = preferences.retryTranslationTask(taskId)

    fun changeTranslationModel(taskId: String, model: String) =
        preferences.changeTranslationModel(taskId, model)

    fun closeTranslation() = preferences.closeTranslation()

    fun completeTranslationFlight(flightId: String) =
        preferences.completeTranslationFlight(flightId)

    fun loadGlobalPreferences() = preferences.load(bookId = null, shelfId = null)

    fun handleSettingsAction(action: SettingsAction): Boolean {
        when (action) {
            is SettingsAction.SelectReaderShelf -> {
                preferences.load(bookId = null, shelfId = action.shelfId)
            }
            is SettingsAction.UpdateEpubReaderAppearance ->
                preferences.updateEpub(action.key, action.settings)
            is SettingsAction.UpdateMangaReaderAppearance ->
                preferences.updateManga(action.key, action.settings)
            is SettingsAction.UpdateReaderSettingsScope ->
                preferences.requestScope(action.kind.bookType(), action.scope)
            is SettingsAction.ResetReaderSettings -> when (action.kind) {
                ReaderSettingsKind.Epub -> preferences.resetEpub()
                ReaderSettingsKind.Manga -> preferences.resetManga()
            }
            is SettingsAction.UpdateReaderMenu ->
                preferences.updateSelectionMenu(action.settings)
            SettingsAction.ConfirmReaderSettingsScope ->
                preferences.confirmScopeChange()
            SettingsAction.CancelReaderSettingsScope ->
                preferences.cancelScopeChange()
            else -> return false
        }
        return true
    }
}

private fun ReaderSettingsKind.bookType(): CatalogBookType = when (this) {
    ReaderSettingsKind.Epub -> CatalogBookType.Epub
    ReaderSettingsKind.Manga -> CatalogBookType.Manga
}
