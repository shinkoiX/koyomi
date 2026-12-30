package app.koyomi.android

import app.koyomi.android.data.ConnectedServices
import app.koyomi.android.data.ReaderBookAppearanceStore
import kotlinx.coroutines.CoroutineScope

internal fun createConnectedReaderPreferencesCoordinator(
    scope: CoroutineScope,
    connectedServices: () -> ConnectedServices?,
    bookAppearanceStore: ReaderBookAppearanceStore,
    failureMessage: (Throwable) -> String,
    onStateChange: (ReaderPreferencesUiState) -> Unit,
) = ReaderPreferencesCoordinator(
    scope = scope,
    loadGlobalEpub = {
        checkNotNull(connectedServices()).apiClient.getReaderAppearanceSettings()
    },
    loadShelfEpub = { shelfId ->
        checkNotNull(connectedServices()).apiClient.getShelfReaderAppearanceSettings(shelfId)
    },
    saveGlobalEpub = { settings ->
        checkNotNull(connectedServices()).apiClient.updateReaderAppearanceSettings(settings)
    },
    saveShelfEpub = { shelfId, settings ->
        checkNotNull(connectedServices()).apiClient.updateShelfReaderAppearanceSettings(
            shelfId,
            settings,
        )
    },
    deleteShelfEpub = { shelfId ->
        checkNotNull(connectedServices()).apiClient.deleteShelfReaderAppearanceSettings(shelfId)
    },
    loadGlobalManga = {
        checkNotNull(connectedServices()).apiClient.getMangaReaderAppearanceSettings()
    },
    loadShelfManga = { shelfId ->
        checkNotNull(connectedServices()).apiClient.getShelfMangaReaderAppearanceSettings(shelfId)
    },
    saveGlobalManga = { settings ->
        checkNotNull(connectedServices()).apiClient.updateMangaReaderAppearanceSettings(settings)
    },
    saveShelfManga = { shelfId, settings ->
        checkNotNull(connectedServices()).apiClient.updateShelfMangaReaderAppearanceSettings(
            shelfId,
            settings,
        )
    },
    deleteShelfManga = { shelfId ->
        checkNotNull(connectedServices()).apiClient.deleteShelfMangaReaderAppearanceSettings(shelfId)
    },
    readBookEpub = { bookId ->
        connectedServices()?.profile?.id?.let { profileId ->
            bookAppearanceStore.readEpub("$profileId:$bookId")
        }
    },
    writeBookEpub = { bookId, override ->
        val profileId = checkNotNull(connectedServices()).profile.id
        bookAppearanceStore.writeEpub("$profileId:$bookId", override)
    },
    readEffectiveEpub = { bookId ->
        connectedServices()?.profile?.id?.let { profileId ->
            bookAppearanceStore.readEffectiveEpub("$profileId:$bookId")
        }
    },
    writeEffectiveEpub = { bookId, settings ->
        val profileId = checkNotNull(connectedServices()).profile.id
        bookAppearanceStore.writeEffectiveEpub("$profileId:$bookId", settings)
    },
    readBookManga = { bookId ->
        connectedServices()?.profile?.id?.let { profileId ->
            bookAppearanceStore.readManga("$profileId:$bookId")
        }
    },
    writeBookManga = { bookId, override ->
        val profileId = checkNotNull(connectedServices()).profile.id
        bookAppearanceStore.writeManga("$profileId:$bookId", override)
    },
    readEffectiveManga = { bookId ->
        connectedServices()?.profile?.id?.let { profileId ->
            bookAppearanceStore.readEffectiveManga("$profileId:$bookId")
        }
    },
    writeEffectiveManga = { bookId, settings ->
        val profileId = checkNotNull(connectedServices()).profile.id
        bookAppearanceStore.writeEffectiveManga("$profileId:$bookId", settings)
    },
    loadSelectionMenu = {
        checkNotNull(connectedServices()).apiClient.getReaderSelectionMenuSettings()
    },
    saveSelectionMenu = { settings ->
        checkNotNull(connectedServices()).apiClient.updateReaderSelectionMenuSettings(settings)
    },
    loadTranslationSettings = {
        checkNotNull(connectedServices()).apiClient.getTranslationSettingsStatus()
    },
    translate = { request, onEvent ->
        checkNotNull(connectedServices()).apiClient.translateReaderSelection(request, onEvent)
    },
    failureMessage = failureMessage,
    onStateChange = onStateChange,
)
