package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubBookAppearanceOverride
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaBookAppearanceOverride
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.ReaderTranslationEvent
import app.koyomi.shared.reader.ReaderTranslationRequest
import app.koyomi.shared.reader.TranslationSettingsStatus
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import app.koyomi.shared.reader.resolve
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

internal class ReaderPreferencesCoordinator(
    private val scope: CoroutineScope,
    private val loadGlobalEpub: suspend () -> EpubReaderAppearanceSettings,
    private val loadShelfEpub: suspend (String) -> EpubReaderAppearanceSettings?,
    private val saveGlobalEpub: suspend (
        EpubReaderAppearanceSettings,
    ) -> EpubReaderAppearanceSettings,
    private val saveShelfEpub: suspend (
        String,
        EpubReaderAppearanceSettings,
    ) -> EpubReaderAppearanceSettings,
    private val deleteShelfEpub: suspend (String) -> Unit,
    private val loadGlobalManga: suspend () -> MangaReaderAppearanceSettings,
    private val loadShelfManga: suspend (String) -> MangaReaderAppearanceSettings?,
    private val saveGlobalManga: suspend (
        MangaReaderAppearanceSettings,
    ) -> MangaReaderAppearanceSettings,
    private val saveShelfManga: suspend (
        String,
        MangaReaderAppearanceSettings,
    ) -> MangaReaderAppearanceSettings,
    private val deleteShelfManga: suspend (String) -> Unit,
    private val readBookEpub: (String) -> EpubBookAppearanceOverride?,
    private val writeBookEpub: (String, EpubBookAppearanceOverride?) -> Unit,
    private val readEffectiveEpub: (String) -> EpubReaderAppearanceSettings?,
    private val writeEffectiveEpub: (String, EpubReaderAppearanceSettings) -> Unit,
    private val readBookManga: (String) -> MangaBookAppearanceOverride?,
    private val writeBookManga: (String, MangaBookAppearanceOverride?) -> Unit,
    private val readEffectiveManga: (String) -> MangaReaderAppearanceSettings? = { null },
    private val writeEffectiveManga: (String, MangaReaderAppearanceSettings) -> Unit = { _, _ -> },
    private val loadSelectionMenu: suspend () -> ReaderSelectionMenuSettings,
    private val saveSelectionMenu: suspend (
        ReaderSelectionMenuSettings,
    ) -> ReaderSelectionMenuSettings,
    private val loadTranslationSettings: suspend () -> TranslationSettingsStatus,
    private val translate: suspend (
        ReaderTranslationRequest,
        suspend (ReaderTranslationEvent) -> Unit,
    ) -> Unit,
    private val failureMessage: (Throwable) -> String,
    private val onStateChange: (ReaderPreferencesUiState) -> Unit,
    private val nowMillis: () -> Long = System::currentTimeMillis,
) {
    private var state = ReaderPreferencesUiState()
    private var loadJob: Job? = null
    private val translationCoordinator = ReaderTranslationCoordinator(
        scope = scope,
        translateRequest = translate,
        failureMessage = failureMessage,
        translationSettings = { state.translationSettings },
        onStateChange = { translation ->
            publish(state.copy(translation = translation))
        },
        nowMillis = nowMillis,
    )
    private val epubSaveMutex = Mutex()
    private val mangaSaveMutex = Mutex()
    private val menuSaveMutex = Mutex()

    fun mangaSettingsForBook(bookId: String): MangaReaderAppearanceSettings {
        val key = bookKey(bookId)
        val cachedEffective = readEffectiveManga(key)
        val base = if (cachedEffective != null && state.bookId != bookId) {
            MangaPreferencesState(globalSettings = cachedEffective)
        } else {
            state.manga
        }
        return base.copy(bookOverride = readBookManga(key)).effectiveSettings
    }

    fun mangaRequestOptionsForBook(
        bookId: String,
        viewportWidthDp: Float,
    ): MangaReaderRequestOptions {
        val effective = mangaSettingsForBook(bookId)
        val resolvedLayout = effective.pageLayoutMode.resolve(viewportWidthDp)
        return MangaReaderRequestOptions(
            pageLayout = resolvedLayout,
            readingDirection = effective.pageTurnDirection,
            includeCoverInDoublePage = effective.doublePageIncludesCover &&
                resolvedLayout == MangaResolvedPageLayout.Double,
        )
    }

    fun load(bookId: String?, shelfId: String?) {
        loadJob?.cancel()
        if (bookId != state.bookId) {
            translationCoordinator.clearAll()
        }
        val bookKey = bookId?.let(::bookKey)
        val epubBookOverride = bookKey?.let(readBookEpub)
        val cachedEffectiveEpub = bookKey?.let(readEffectiveEpub)
        val mangaBookOverride = bookKey?.let(readBookManga)
        val cachedEffectiveManga = bookKey?.let(readEffectiveManga)
        val baseManga = when {
            shelfId != null && shelfId == state.shelfId -> state.manga
            cachedEffectiveManga != null -> MangaPreferencesState(globalSettings = cachedEffectiveManga)
            else -> MangaPreferencesState()
        }
        publish(
            ReaderPreferencesUiState(
                bookId = bookId,
                shelfId = shelfId,
                epub = EpubPreferencesState(
                    globalSettings = cachedEffectiveEpub ?: epubReaderAppearanceDefaults,
                    bookOverride = epubBookOverride,
                    scope = effectiveScope(epubBookOverride != null, false),
                ),
                manga = baseManga.copy(
                    bookOverride = mangaBookOverride,
                    scope = effectiveScope(mangaBookOverride != null, false),
                ),
                translation = translationCoordinator.currentState(),
                isLoading = true,
            ),
        )
        loadJob = scope.launch {
            runCatching {
                loadPreferences(shelfId)
            }.onSuccess { loaded ->
                if (state.bookId == bookId && state.shelfId == shelfId) {
                    val nextState = state.copy(
                            epub = state.epub.copy(
                                globalSettings = loaded.globalEpub,
                                shelfSettings = loaded.shelfEpub,
                                scope = effectiveScope(
                                    state.epub.bookOverride != null,
                                    loaded.shelfEpub != null,
                                ),
                            ),
                            manga = state.manga.copy(
                                globalSettings = loaded.globalManga,
                                shelfSettings = loaded.shelfManga,
                                scope = effectiveScope(
                                    state.manga.bookOverride != null,
                                    loaded.shelfManga != null,
                                ),
                            ),
                            selectionMenu = loaded.selectionMenu,
                            translationSettings = loaded.translationSettings,
                            isLoading = false,
                        )
                    bookKey?.let { key ->
                        writeEffectiveEpub(key, nextState.epub.effectiveSettings)
                        writeEffectiveManga(key, nextState.manga.effectiveSettings)
                    }
                    publish(nextState)
                }
            }.onFailure(::publishFailure)
        }
    }

    fun updateEpub(
        key: EpubAppearanceSettingKey,
        settings: EpubReaderAppearanceSettings,
    ) {
        val current = state.epub
        when (current.scope) {
            ReaderSettingsScope.Book -> {
                val override = EpubBookAppearanceOverride(
                    settings = settings,
                    keys = current.bookOverride?.keys.orEmpty() + key,
                )
                writeBookEpub(requireBookKey(), override)
                publish(state.copy(epub = current.copy(bookOverride = override)))
            }
            ReaderSettingsScope.Shelf -> {
                val shelfId = checkNotNull(state.shelfId)
                val override = current.bookOverride?.without(key)
                state.bookId?.let { writeBookEpub(requireBookKey(), override) }
                publish(
                    state.copy(
                        epub = current.copy(
                            shelfSettings = settings,
                            bookOverride = override,
                        ),
                    ),
                )
                saveEpub { saveShelfEpub(shelfId, settings) }
            }
            ReaderSettingsScope.Global -> {
                val override = current.bookOverride?.without(key)
                state.bookId?.let { writeBookEpub(requireBookKey(), override) }
                publish(
                    state.copy(
                        epub = current.copy(
                            globalSettings = settings,
                            bookOverride = override,
                        ),
                    ),
                )
                saveEpub { saveGlobalEpub(settings) }
            }
        }
    }

    fun updateManga(
        key: MangaAppearanceSettingKey,
        settings: MangaReaderAppearanceSettings,
    ) {
        val current = state.manga
        when (current.scope) {
            ReaderSettingsScope.Book -> {
                val override = MangaBookAppearanceOverride(
                    settings = settings,
                    keys = current.bookOverride?.keys.orEmpty() + key,
                )
                writeBookManga(requireBookKey(), override)
                publish(state.copy(manga = current.copy(bookOverride = override)))
            }
            ReaderSettingsScope.Shelf -> {
                val shelfId = checkNotNull(state.shelfId)
                val override = current.bookOverride?.without(key)
                state.bookId?.let { writeBookManga(requireBookKey(), override) }
                publish(
                    state.copy(
                        manga = current.copy(
                            shelfSettings = settings,
                            bookOverride = override,
                        ),
                    ),
                )
                saveManga { saveShelfManga(shelfId, settings) }
            }
            ReaderSettingsScope.Global -> {
                val override = current.bookOverride?.without(key)
                state.bookId?.let { writeBookManga(requireBookKey(), override) }
                publish(
                    state.copy(
                        manga = current.copy(
                            globalSettings = settings,
                            bookOverride = override,
                        ),
                    ),
                )
                saveManga { saveGlobalManga(settings) }
            }
        }
    }

    fun requestScope(bookType: CatalogBookType, targetScope: ReaderSettingsScope) {
        val clearsBook = when (bookType) {
            CatalogBookType.Epub -> state.epub.bookOverride?.keys?.isNotEmpty() == true
            CatalogBookType.Manga -> state.manga.bookOverride?.keys?.isNotEmpty() == true
        } && targetScope != ReaderSettingsScope.Book
        val clearsShelf = when (bookType) {
            CatalogBookType.Epub -> state.epub.shelfSettings != null
            CatalogBookType.Manga -> state.manga.shelfSettings != null
        } && targetScope == ReaderSettingsScope.Global
        if (clearsBook || clearsShelf) {
            publish(
                state.copy(
                    pendingScopeChange = ReaderScopeChangeRequest(
                        bookType = bookType,
                        targetScope = targetScope,
                        clearsBookOverride = clearsBook,
                        clearsShelfSettings = clearsShelf,
                    ),
                ),
            )
        } else {
            applyScope(bookType, targetScope, clearBook = false, clearShelf = false)
        }
    }

    fun confirmScopeChange() {
        val request = state.pendingScopeChange ?: return
        applyScope(
            request.bookType,
            request.targetScope,
            request.clearsBookOverride,
            request.clearsShelfSettings,
        )
    }

    fun cancelScopeChange() = publish(state.copy(pendingScopeChange = null))

    fun resetEpub() {
        when (state.epub.scope) {
            ReaderSettingsScope.Book -> {
                writeBookEpub(requireBookKey(), null)
                publish(state.copy(epub = state.epub.copy(bookOverride = null)))
            }
            ReaderSettingsScope.Shelf -> {
                val shelfId = checkNotNull(state.shelfId)
                publish(state.copy(epub = state.epub.copy(shelfSettings = null)))
                saveEpub {
                    deleteShelfEpub(shelfId)
                    state.epub.globalSettings
                }
            }
            ReaderSettingsScope.Global -> {
                publish(
                    state.copy(
                        epub = state.epub.copy(globalSettings = epubReaderAppearanceDefaults),
                    ),
                )
                saveEpub { saveGlobalEpub(epubReaderAppearanceDefaults) }
            }
        }
    }

    fun resetManga() {
        when (state.manga.scope) {
            ReaderSettingsScope.Book -> {
                writeBookManga(requireBookKey(), null)
                publish(state.copy(manga = state.manga.copy(bookOverride = null)))
            }
            ReaderSettingsScope.Shelf -> {
                val shelfId = checkNotNull(state.shelfId)
                publish(state.copy(manga = state.manga.copy(shelfSettings = null)))
                saveManga {
                    deleteShelfManga(shelfId)
                    state.manga.globalSettings
                }
            }
            ReaderSettingsScope.Global -> {
                publish(
                    state.copy(
                        manga = state.manga.copy(globalSettings = mangaReaderAppearanceDefaults),
                    ),
                )
                saveManga { saveGlobalManga(mangaReaderAppearanceDefaults) }
            }
        }
    }

    fun updateSelectionMenu(settings: ReaderSelectionMenuSettings) {
        publish(state.copy(selectionMenu = settings))
        scope.launch {
            menuSaveMutex.withLock {
                runCatching { saveSelectionMenu(settings) }
                    .onFailure(::publishFailure)
            }
        }
    }

    fun translate(
        request: ReaderTranslationRequest,
        origin: ReaderTranslationOriginPoint? = null,
    ) = translationCoordinator.translate(request, origin)

    fun openTranslationTask(taskId: String) = translationCoordinator.openTask(taskId)

    fun cancelTranslationTask(taskId: String) = translationCoordinator.cancelTask(taskId)

    fun retryTranslationTask(taskId: String) = translationCoordinator.retryTask(taskId)

    fun changeTranslationModel(taskId: String, model: String) =
        translationCoordinator.changeModel(taskId, model)

    fun closeTranslation() = translationCoordinator.closeDialog()

    fun completeTranslationFlight(flightId: String) =
        translationCoordinator.completeFlight(flightId)

    fun clearTranslations() = translationCoordinator.clearAll()

    private suspend fun loadPreferences(shelfId: String?): LoadedPreferences = coroutineScope {
        val globalEpub = async { loadGlobalEpub() }
        val shelfEpub = async { shelfId?.let { loadShelfEpub(it) } }
        val globalManga = async { loadGlobalManga() }
        val shelfManga = async { shelfId?.let { loadShelfManga(it) } }
        val selectionMenu = async { loadSelectionMenu() }
        val translationSettings = async { loadTranslationSettings() }
        LoadedPreferences(
            globalEpub = globalEpub.await(),
            shelfEpub = shelfEpub.await(),
            globalManga = globalManga.await(),
            shelfManga = shelfManga.await(),
            selectionMenu = selectionMenu.await(),
            translationSettings = translationSettings.await(),
        )
    }

    private fun applyScope(
        bookType: CatalogBookType,
        scope: ReaderSettingsScope,
        clearBook: Boolean,
        clearShelf: Boolean,
    ) {
        when (bookType) {
            CatalogBookType.Epub -> {
                if (clearBook) writeBookEpub(requireBookKey(), null)
                if (clearShelf) {
                    val shelfId = checkNotNull(state.shelfId)
                    saveEpub {
                        deleteShelfEpub(shelfId)
                        state.epub.globalSettings
                    }
                }
                publish(
                    state.copy(
                        epub = state.epub.copy(
                            bookOverride = state.epub.bookOverride.takeUnless { clearBook },
                            shelfSettings = state.epub.shelfSettings.takeUnless { clearShelf },
                            scope = scope,
                        ),
                        pendingScopeChange = null,
                    ),
                )
            }
            CatalogBookType.Manga -> {
                if (clearBook) writeBookManga(requireBookKey(), null)
                if (clearShelf) {
                    val shelfId = checkNotNull(state.shelfId)
                    saveManga {
                        deleteShelfManga(shelfId)
                        state.manga.globalSettings
                    }
                }
                publish(
                    state.copy(
                        manga = state.manga.copy(
                            bookOverride = state.manga.bookOverride.takeUnless { clearBook },
                            shelfSettings = state.manga.shelfSettings.takeUnless { clearShelf },
                            scope = scope,
                        ),
                        pendingScopeChange = null,
                    ),
                )
            }
        }
    }

    private fun saveEpub(request: suspend () -> EpubReaderAppearanceSettings) {
        scope.launch {
            epubSaveMutex.withLock {
                runCatching { request() }.onFailure(::publishFailure)
            }
        }
    }

    private fun saveManga(request: suspend () -> MangaReaderAppearanceSettings) {
        scope.launch {
            mangaSaveMutex.withLock {
                runCatching { request() }.onFailure(::publishFailure)
            }
        }
    }

    private fun publishFailure(error: Throwable) {
        publish(state.copy(isLoading = false, error = failureMessage(error)))
    }

    private fun requireBookKey(): String = bookKey(checkNotNull(state.bookId))

    private fun bookKey(bookId: String): String = bookId

    private fun publish(nextState: ReaderPreferencesUiState) {
        if (
            state.bookId == nextState.bookId &&
            !state.isLoading &&
            !nextState.isLoading
        ) {
            if (state.epub.effectiveSettings != nextState.epub.effectiveSettings) {
                nextState.bookId?.let { bookId ->
                    writeEffectiveEpub(bookKey(bookId), nextState.epub.effectiveSettings)
                }
            }
            if (state.manga.effectiveSettings != nextState.manga.effectiveSettings) {
                nextState.bookId?.let { bookId ->
                    writeEffectiveManga(bookKey(bookId), nextState.manga.effectiveSettings)
                }
            }
        }
        state = nextState
        onStateChange(nextState)
    }
}
