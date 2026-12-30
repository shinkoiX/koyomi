package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.feature.reader.ReaderTranslationTaskStatus
import app.koyomi.shared.reader.EpubAppearanceSettingKey
import app.koyomi.shared.reader.EpubBookAppearanceOverride
import app.koyomi.shared.reader.MangaAppearanceSettingKey
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderSettingsScope
import app.koyomi.shared.reader.ReaderTranslationEvent
import app.koyomi.shared.reader.ReaderTranslationRequest
import app.koyomi.shared.reader.TranslationSettingsStatus
import app.koyomi.shared.reader.epubReaderAppearanceDefaults
import app.koyomi.shared.reader.mangaReaderAppearanceDefaults
import app.koyomi.shared.reader.readerSelectionMenuDefaults
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ReaderPreferencesCoordinatorTest {
    @Test
    fun mergesGlobalShelfAndBookSettingsAndPersistsBookKeys() {
        val environment = ReaderPreferencesEnvironment(
            globalEpub = epubReaderAppearanceDefaults.copy(fontSize = 16f),
            shelfEpub = epubReaderAppearanceDefaults.copy(
                fontSize = 17f,
                lineHeight = 2f,
            ),
            bookEpub = EpubBookAppearanceOverride(
                settings = epubReaderAppearanceDefaults.copy(fontSize = 24f),
                keys = setOf(EpubAppearanceSettingKey.FontSize),
            ),
        )
        val coordinator = environment.coordinator()

        coordinator.load("book-1", "shelf-1")

        assertEquals(24f, environment.state.epub.effectiveSettings.fontSize)
        assertEquals(2f, environment.state.epub.effectiveSettings.lineHeight)
        assertEquals(ReaderSettingsScope.Book, environment.state.epub.scope)
        assertFalse(environment.state.isLoading)

        coordinator.requestScope(CatalogBookType.Epub, ReaderSettingsScope.Book)
        coordinator.updateEpub(
            EpubAppearanceSettingKey.BackgroundColor,
            environment.state.epub.editorSettings.copy(
                backgroundColor = app.koyomi.shared.reader.ReaderBackgroundColor.Warm,
            ),
        )

        assertEquals(
            setOf(
                EpubAppearanceSettingKey.FontSize,
                EpubAppearanceSettingKey.BackgroundColor,
            ),
            environment.bookEpub?.keys,
        )
    }

    @Test
    fun publishesCachedEffectiveEpubSettingsBeforeServerSettings() {
        val cached = epubReaderAppearanceDefaults.copy(fontSize = 23f, lineHeight = 2.1f)
        val remote = epubReaderAppearanceDefaults.copy(fontSize = 19f, lineHeight = 1.8f)
        val environment = ReaderPreferencesEnvironment(
            globalEpub = remote,
            cachedEffectiveEpub = cached,
        )

        environment.coordinator().load("book-1", "shelf-1")

        assertEquals(cached, environment.publishedStates.first().epub.effectiveSettings)
        assertEquals(remote, environment.state.epub.effectiveSettings)
        assertEquals(remote, environment.cachedEffectiveEpub)
    }

    @Test
    fun publishesCachedEffectiveMangaSettingsAndResolvesRequestOptionsBeforeLoad() {
        val cachedManga = mangaReaderAppearanceDefaults.copy(
            pageLayoutMode = MangaPageLayout.Adaptive,
            pageTurnDirection = MangaReadingDirection.LeftToRight,
            doublePageIncludesCover = true,
        )
        val remoteManga = mangaReaderAppearanceDefaults.copy(
            pageLayoutMode = MangaPageLayout.Single,
            pageTurnDirection = MangaReadingDirection.RightToLeft,
            doublePageIncludesCover = false,
        )
        val environment = ReaderPreferencesEnvironment(
            globalManga = remoteManga,
            cachedEffectiveManga = cachedManga,
        )
        val coordinator = environment.coordinator()

        val initialOptions = coordinator.mangaRequestOptionsForBook("book-1", viewportWidthDp = 1_100f)
        assertEquals(MangaResolvedPageLayout.Double, initialOptions.pageLayout)
        assertEquals(MangaReadingDirection.LeftToRight, initialOptions.readingDirection)
        assertTrue(initialOptions.includeCoverInDoublePage)

        coordinator.load("book-1", "shelf-1")
        assertEquals(cachedManga, environment.publishedStates.first().manga.effectiveSettings)
        assertEquals(remoteManga, environment.state.manga.effectiveSettings)
        assertEquals(remoteManga, environment.cachedEffectiveManga)
    }

    @Test
    fun confirmsDestructiveScopeChangeBeforeClearingSpecificSettings() {
        val environment = ReaderPreferencesEnvironment(
            shelfManga = mangaReaderAppearanceDefaults.copy(
                backgroundColor = MangaBackgroundColor.Gray,
            ),
        )
        environment.bookManga = app.koyomi.shared.reader.MangaBookAppearanceOverride(
            settings = mangaReaderAppearanceDefaults.copy(pageScale = 130),
            keys = setOf(MangaAppearanceSettingKey.PageScale),
        )
        val coordinator = environment.coordinator()
        coordinator.load("book-1", "shelf-1")

        coordinator.requestScope(CatalogBookType.Manga, ReaderSettingsScope.Global)

        assertTrue(environment.state.pendingScopeChange?.clearsBookOverride == true)
        assertTrue(environment.state.pendingScopeChange?.clearsShelfSettings == true)
        assertFalse(environment.deletedMangaShelf)

        coordinator.confirmScopeChange()

        assertNull(environment.bookManga)
        assertTrue(environment.deletedMangaShelf)
        assertEquals(ReaderSettingsScope.Global, environment.state.manga.scope)
        assertNull(environment.state.pendingScopeChange)
    }

    @Test
    fun publishesBackgroundTranslationTasksAndDismissesViewedCompletedTasks() {
        val environment = ReaderPreferencesEnvironment()
        val coordinator = environment.coordinator()
        coordinator.load(null, null)
        val reversedMenu = readerSelectionMenuDefaults.copy(
            actions = readerSelectionMenuDefaults.actions.reversed(),
        )

        coordinator.updateSelectionMenu(reversedMenu)
        coordinator.translate(
            ReaderTranslationRequest(selectedText = "Hello"),
            origin = ReaderTranslationOriginPoint(120f, 340f),
        )

        assertEquals(reversedMenu, environment.savedMenu)
        assertFalse(environment.state.translation.isDialogOpen)
        assertEquals(1, environment.state.translation.tasks.size)
        assertEquals(1, environment.state.translation.flights.size)

        val task = environment.state.translation.tasks.single()
        assertEquals("Translated text", task.text)
        assertEquals("model", task.selectedModel)
        assertEquals(ReaderTranslationTaskStatus.Ready, task.status)

        coordinator.openTranslationTask(task.id)
        assertTrue(environment.state.translation.isDialogOpen)

        coordinator.changeTranslationModel(task.id, "model-2")
        assertEquals("model-2", environment.translationRequests.last().model)
        assertEquals("model-2", environment.state.translation.activeTask?.selectedModel)
        assertEquals("Translated text", environment.state.translation.activeTask?.text)

        coordinator.closeTranslation()
        assertFalse(environment.state.translation.isDialogOpen)
        assertTrue(environment.state.translation.tasks.isEmpty())
    }

    @Test
    fun keepsStreamingTaskPinnedOnCloseAndRemovesOnCancel() {
        val firstGate = CompletableDeferred<Unit>()
        val secondGate = CompletableDeferred<Unit>()
        val environment = ReaderPreferencesEnvironment(
            onTranslate = { request, onEvent ->
                if (request.selectedText == "First") {
                    onEvent(ReaderTranslationEvent.Thinking("Step 1"))
                    firstGate.await()
                    onEvent(ReaderTranslationEvent.Text("Done 1"))
                    onEvent(ReaderTranslationEvent.Done(cacheHit = false))
                } else {
                    secondGate.await()
                    onEvent(ReaderTranslationEvent.Text("Done 2"))
                    onEvent(ReaderTranslationEvent.Done(cacheHit = false))
                }
            },
        )
        val coordinator = environment.coordinator()
        coordinator.load("book-1", "shelf-1")

        coordinator.translate(ReaderTranslationRequest(bookId = "book-1", selectedText = "First"))
        coordinator.translate(ReaderTranslationRequest(bookId = "book-1", selectedText = "Second"))

        assertEquals(2, environment.state.translation.tasks.size)
        assertFalse(environment.state.translation.isDialogOpen)

        val firstId = environment.state.translation.tasks[0].id
        val secondId = environment.state.translation.tasks[1].id

        coordinator.openTranslationTask(firstId)
        assertEquals(firstId, environment.state.translation.activeTaskId)
        coordinator.closeTranslation()
        assertFalse(environment.state.translation.isDialogOpen)
        assertEquals(2, environment.state.translation.tasks.size)

        coordinator.openTranslationTask(firstId)
        coordinator.cancelTranslationTask(firstId)
        assertFalse(environment.state.translation.isDialogOpen)
        assertEquals(listOf(secondId), environment.state.translation.tasks.map { it.id })

        secondGate.complete(Unit)
        assertEquals(ReaderTranslationTaskStatus.Ready, environment.state.translation.tasks.single().status)
        assertEquals("Done 2", environment.state.translation.tasks.single().text)
    }

    @Test
    fun supportsGeminiTranslationProviderAndDefaultModel() {
        val geminiStatus = translationStatus(
            provider = "gemini",
            baseUrl = "https://generativelanguage.googleapis.com/v1beta",
            defaultModel = "gemini-2.5-flash",
            models = listOf("gemini-2.5-flash", "gemini-2.5-pro"),
        )
        assertTrue(geminiStatus.isLlmProvider)
        assertTrue(geminiStatus.isConfigured)

        var currentTimeMillis = 1_000L
        val environment = ReaderPreferencesEnvironment(
            translationStatus = geminiStatus,
            nowMillis = { currentTimeMillis },
            onTranslate = { _, onEvent ->
                onEvent(ReaderTranslationEvent.Thinking("Analyzing text"))
                currentTimeMillis = 2_400L
                onEvent(ReaderTranslationEvent.Text("Translated "))
                onEvent(ReaderTranslationEvent.Text("text"))
                onEvent(ReaderTranslationEvent.Done(cacheHit = false))
            },
        )
        val coordinator = environment.coordinator()
        coordinator.load(null, null)

        coordinator.translate(
            ReaderTranslationRequest(selectedText = "おはよう"),
        )

        val task = environment.state.translation.tasks.single()
        assertEquals("gemini-2.5-flash", environment.translationRequests.last().model)
        assertEquals("gemini-2.5-flash", task.selectedModel)
        assertEquals("Analyzing text", task.thinkingText)
        assertEquals("Translated text", task.text)
        assertEquals(1_000L, task.startedAtMillis)
        assertEquals(1_400L, task.elapsedMillis)
        assertEquals(ReaderTranslationTaskStatus.Ready, task.status)
    }
}

private class ReaderPreferencesEnvironment(
    var globalEpub: app.koyomi.shared.reader.EpubReaderAppearanceSettings =
        epubReaderAppearanceDefaults,
    var shelfEpub: app.koyomi.shared.reader.EpubReaderAppearanceSettings? = null,
    var bookEpub: EpubBookAppearanceOverride? = null,
    var globalManga: app.koyomi.shared.reader.MangaReaderAppearanceSettings =
        mangaReaderAppearanceDefaults,
    var shelfManga: app.koyomi.shared.reader.MangaReaderAppearanceSettings? = null,
    var cachedEffectiveEpub: app.koyomi.shared.reader.EpubReaderAppearanceSettings? = null,
    var cachedEffectiveManga: app.koyomi.shared.reader.MangaReaderAppearanceSettings? = null,
    var translationStatus: TranslationSettingsStatus = translationStatus(),
    val nowMillis: () -> Long = { 0L },
    val onTranslate: suspend (
        ReaderTranslationRequest,
        suspend (ReaderTranslationEvent) -> Unit,
    ) -> Unit = { _, onEvent ->
        onEvent(ReaderTranslationEvent.Text("Translated "))
        onEvent(ReaderTranslationEvent.Text("text"))
        onEvent(ReaderTranslationEvent.Done(cacheHit = false))
    },
) {
    var bookManga: app.koyomi.shared.reader.MangaBookAppearanceOverride? = null
    var state = ReaderPreferencesUiState()
    var deletedEpubShelf = false
    var deletedMangaShelf = false
    var savedMenu: ReaderSelectionMenuSettings? = null
    val translationRequests = mutableListOf<ReaderTranslationRequest>()
    val publishedStates = mutableListOf<ReaderPreferencesUiState>()

    fun coordinator() = ReaderPreferencesCoordinator(
        scope = CoroutineScope(Dispatchers.Unconfined),
        loadGlobalEpub = { globalEpub },
        loadShelfEpub = { shelfEpub },
        saveGlobalEpub = { globalEpub = it; it },
        saveShelfEpub = { _, settings -> shelfEpub = settings; settings },
        deleteShelfEpub = { deletedEpubShelf = true; shelfEpub = null },
        loadGlobalManga = { globalManga },
        loadShelfManga = { shelfManga },
        saveGlobalManga = { globalManga = it; it },
        saveShelfManga = { _, settings -> shelfManga = settings; settings },
        deleteShelfManga = { deletedMangaShelf = true; shelfManga = null },
        readBookEpub = { bookEpub },
        writeBookEpub = { _, override -> bookEpub = override },
        readEffectiveEpub = { cachedEffectiveEpub },
        writeEffectiveEpub = { _, settings -> cachedEffectiveEpub = settings },
        readBookManga = { bookManga },
        writeBookManga = { _, override -> bookManga = override },
        readEffectiveManga = { cachedEffectiveManga },
        writeEffectiveManga = { _, settings -> cachedEffectiveManga = settings },
        loadSelectionMenu = { readerSelectionMenuDefaults },
        saveSelectionMenu = { savedMenu = it; it },
        loadTranslationSettings = { translationStatus },
        translate = { request, onEvent ->
            translationRequests += request
            onTranslate(request, onEvent)
        },
        failureMessage = { "Reader settings could not be loaded." },
        onStateChange = {
            state = it
            publishedStates += it
        },
        nowMillis = nowMillis,
    )
}

private fun translationStatus(
    provider: String = "openai",
    baseUrl: String = "https://example.test",
    defaultModel: String = "model",
    models: List<String> = listOf("model"),
) = TranslationSettingsStatus(
    apiKeyConfigured = true,
    apiKeyMasked = "configured",
    baseUrl = baseUrl,
    defaultModel = defaultModel,
    deeplxApiKeyConfigured = false,
    deeplxApiKeyMasked = "",
    deeplxBaseUrl = "",
    geminiApiKeyConfigured = provider == "gemini",
    geminiApiKeyMasked = if (provider == "gemini") "configured" else "",
    geminiBaseUrl = if (provider == "gemini") baseUrl else "",
    geminiDefaultModel = if (provider == "gemini") defaultModel else "",
    geminiModels = if (provider == "gemini") models else emptyList(),
    models = models,
    openAiApiKeyConfigured = provider == "openai",
    openAiApiKeyMasked = if (provider == "openai") "configured" else "",
    openAiBaseUrl = if (provider == "openai") baseUrl else "",
    openAiDefaultModel = if (provider == "openai") defaultModel else "",
    openAiModels = if (provider == "openai") models else emptyList(),
    provider = provider,
    targetLang = "ZH",
)
