package app.koyomi.android

import android.app.Application
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.koyomi.android.data.ConnectedServices
import app.koyomi.android.data.ConnectedCoverImageLoader
import app.koyomi.android.data.ServerProfile
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.feature.settings.SettingsAction
import app.koyomi.shared.catalog.LocalBook
import app.koyomi.shared.navigation.AppDestination
import app.koyomi.shared.network.KoyomiApiException
import app.koyomi.shared.network.normalizeServerUrl
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class KoyomiAppViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as KoyomiApplication).container
    private val mutableState = MutableStateFlow(AppUiState())
    val state = mutableState.asStateFlow()

    private val mutableUsername = MutableStateFlow("")
    val username = mutableUsername.asStateFlow()
    private val mutablePassword = MutableStateFlow("")
    val password = mutablePassword.asStateFlow()

    private var connectedServices: ConnectedServices? = null
    internal val coverImageLoader = ConnectedCoverImageLoader { connectedServices?.apiClient }
    private var catalogObservation: Job? = null
    private var catalogRefresh: Job? = null
    private var lastCatalogRefreshAtMillis = 0L
    private var pendingProfile: ServerProfile? = null
    private val searchCoordinator = CatalogSearchCoordinator(
        scope = viewModelScope,
        searchBooks = { query ->
            val profile = checkNotNull(connectedServices).profile
            container.catalogRepository.search(profile.id, query).map(LocalBook::toCatalogBook)
        },
        onStateChange = { search ->
            mutableState.update { it.copy(search = search) }
        },
    )
    private val bookContentCoordinator = BookContentCoordinator(
        scope = viewModelScope,
        loadChapters = { bookId ->
            checkNotNull(connectedServices).apiClient.getBookChapters(bookId)
                .chapters
                .map { it.toCatalogChapter() }
        },
        updateVolumeCompletion = { bookId, volumeId, completed, through ->
            checkNotNull(connectedServices).apiClient.setMangaVolumeCompleted(
                bookId = bookId,
                volumeId = volumeId,
                completed = completed,
                through = through,
            )
        },
        refreshCatalog = {
            checkNotNull(connectedServices).syncService.synchronize()
        },
        onMessage = { message ->
            showNotice(message)
        },
        onStateChange = { bookContent ->
            mutableState.update { it.copy(bookContent = bookContent) }
        },
    )
    private val bookMutationCoordinator = BookMutationCoordinator(
        scope = viewModelScope,
        readBook = { bookId ->
            state.value.catalog.books.first { it.id == bookId }
        },
        updateBook = { bookId, transform ->
            mutableState.update { it.updateBook(bookId, transform) }
        },
        updateFavorite = { bookId, favorite ->
            checkNotNull(connectedServices).apiClient.setFavorite(bookId, favorite)
        },
        updateCompleted = { bookId, completed ->
            checkNotNull(connectedServices).apiClient.setCompleted(bookId, completed)
        },
        refreshCatalog = {
            checkNotNull(connectedServices).syncService.synchronize()
        },
        onMessage = { message ->
            showNotice(message)
        },
        onStateChange = { bookMutations ->
            mutableState.update { it.copy(bookMutations = bookMutations) }
        },
    )

    init {
        bootstrap()
    }

    fun updateServerAddress(value: String) = updateConnection {
        copy(serverAddress = value, error = null)
    }

    fun updateAllowSelfSigned(value: Boolean) = updateConnection {
        copy(allowSelfSigned = value, error = null)
    }

    fun updateUsername(value: String) = mutableUsername.run { this.value = value }

    fun updatePassword(value: String) = mutablePassword.run { this.value = value }

    fun connect() {
        val connection = state.value.connection
        val profile = ServerProfile(
            id = "",
            baseUrl = normalizeServerUrl(connection.serverAddress),
            allowSelfSigned = connection.allowSelfSigned,
        )
        pendingProfile = profile
        if (connection.usesInsecureTransport) {
            updateConnection { copy(stage = ConnectionStage.SecurityWarning, error = null) }
        } else {
            connectToPendingProfile()
        }
    }

    fun confirmSecurityWarning() = connectToPendingProfile()

    fun dismissSecurityWarning() {
        pendingProfile = null
        updateConnection { copy(stage = ConnectionStage.ServerSetup) }
    }

    fun login() {
        val services = connectedServices ?: return
        viewModelScope.launch {
            updateConnection { copy(isBusy = true, error = null) }
            runCatching {
                services.apiClient.login(mutableUsername.value, mutablePassword.value)
            }.onSuccess { auth ->
                container.sessions.saveToken(services.profile.id, auth.accessToken)
                mutablePassword.value = ""
                synchronizeAndOpen(auth.session.displayName)
            }.onFailure { error ->
                updateConnection {
                    copy(isBusy = false, error = error.userMessage("Sign-in failed."))
                }
            }
        }
    }

    fun oidcLoginUrl(): String? = connectedServices?.apiClient?.oidcLoginUrl()

    fun handleOidcCallback(uri: String) {
        val code = readQueryParameter(uri, "code")
        if (code.isNullOrBlank()) {
            updateConnection { copy(error = "Browser sign-in did not complete.") }
            return
        }
        val services = connectedServices ?: return
        viewModelScope.launch {
            updateConnection { copy(isBusy = true, error = null) }
            runCatching { services.apiClient.exchangeOidcCode(code) }
                .onSuccess { auth ->
                    container.sessions.saveToken(services.profile.id, auth.accessToken)
                    synchronizeAndOpen(auth.session.displayName)
                }
                .onFailure { error ->
                    updateConnection {
                        copy(isBusy = false, error = error.userMessage("Browser sign-in failed."))
                    }
                }
        }
    }

    fun browseOffline() {
        updateConnection { copy(stage = ConnectionStage.Ready, isBusy = false, error = null) }
        showNotice("Offline · showing the latest local catalog", canRetry = true)
    }

    fun retrySync() = refreshCatalog(reportSuccess = true)

    fun refreshCatalog(reportSuccess: Boolean = false) {
        val services = connectedServices ?: return
        if (state.value.connection.stage != ConnectionStage.Ready ||
            catalogRefresh?.isActive == true ||
            (!reportSuccess && System.currentTimeMillis() - lastCatalogRefreshAtMillis < 30_000L)
        ) {
            return
        }
        if (reportSuccess) showNotice("Refreshing library…")
        catalogRefresh = viewModelScope.launch {
            runCatching { services.syncService.synchronize() }
                .onSuccess {
                    lastCatalogRefreshAtMillis = System.currentTimeMillis()
                    if (reportSuccess) showNotice("Library is up to date")
                }
                .onFailure { error ->
                    showNotice(
                        error.userMessage("Could not reach the server."),
                        canRetry = true,
                    )
                }
        }
    }

    fun dismissNotice() = mutableState.update { it.copy(notice = null) }

    fun navigate(destination: AppDestination) =
        mutableState.update { it.navigateToPrimary(destination) }

    fun openTransient(destination: AppDestination) =
        mutableState.update { it.navigateToTransient(destination) }

    fun openBook(bookId: String) {
        mutableState.update { it.selectBook(bookId).navigateToBook(bookId) }
        bookContentCoordinator.load(bookId)
    }

    fun openShelves() = openTransient(AppDestination.Shelves)

    fun openShelf(shelfId: String) = mutableState.update { it.navigateToShelf(shelfId) }

    fun openCollection(shelfId: String, collectionId: String) =
        mutableState.update { it.navigateToCollection(shelfId, collectionId) }

    fun continueReading(bookId: String) {
        mutableState.update { it.selectBook(bookId) }
        openReader()
    }

    fun retryBookContent() = bookContentCoordinator.retry()

    fun openReader(chapterId: String? = null) {
        val selectedId = state.value.selectedBookId ?: return
        val selectedBook = state.value.catalog.books.firstOrNull { it.id == selectedId }
            ?: state.value.selectedBookSnapshot
            ?: return
        mutableState.update { current ->
            current.navigateToReader(readerDestination(selectedBook.type)).copy(
                epubReader = null,
                mangaReader = null,
                mangaPageImages = emptyMap(),
                readerLoading = true,
                readerError = null,
            )
        }
        val services = connectedServices ?: return
        viewModelScope.launch {
            val result = when (selectedBook.type) {
                CatalogBookType.Epub -> runCatching {
                    services.apiClient.getEpubReader(selectedId, chapterId)
                }.onSuccess { reader ->
                    mutableState.update {
                        it.copy(epubReader = reader, readerLoading = false)
                    }
                }
                CatalogBookType.Manga -> runCatching {
                    services.apiClient.getMangaReader(selectedId, chapterId)
                }.onSuccess { reader ->
                    mutableState.update {
                        it.copy(mangaReader = reader, readerLoading = false)
                    }
                    loadMangaPage(0)
                }
            }
            result.onFailure { error ->
                mutableState.update {
                    it.copy(
                        readerLoading = false,
                        readerError = error.userMessage(
                            "Online reading requires a connection to the server.",
                        ),
                    )
                }
            }
        }
    }

    fun loadMangaPage(index: Int) {
        val current = state.value
        if (index in current.mangaPageImages) return
        val page = current.mangaReader?.pages?.firstOrNull { it.index == index } ?: return
        val services = connectedServices ?: return
        viewModelScope.launch {
            runCatching { services.apiClient.getBytes(page.imageUrl) }
                .onSuccess { bytes ->
                    mutableState.update {
                        it.copy(mangaPageImages = it.mangaPageImages + (index to bytes))
                    }
                }
                .onFailure { error ->
                    mutableState.update {
                        it.copy(readerError = error.userMessage("A manga page could not be loaded."))
                    }
                }
        }
    }

    fun goBack() = mutableState.update(AppUiState::navigateBack)

    fun openSearch() = searchCoordinator.open()

    fun closeSearch() = searchCoordinator.close()

    fun updateSearchQuery(query: String) = searchCoordinator.updateQuery(query)

    fun toggleFavorite(bookId: String) = bookMutationCoordinator.toggleFavorite(bookId)

    fun toggleCompleted(bookId: String) = bookMutationCoordinator.toggleCompleted(bookId)

    fun setFavorite(bookIds: List<String>, favorite: Boolean) =
        bookMutationCoordinator.setFavorite(bookIds, favorite)

    fun setCompleted(bookIds: List<String>, completed: Boolean) =
        bookMutationCoordinator.setCompleted(bookIds, completed)

    fun updateMangaVolumeCompletion(
        volumeId: String,
        completed: Boolean,
        through: Boolean,
    ) {
        bookContentCoordinator.updateVolumeCompletion(volumeId, completed, through)
    }

    fun updateSettings(action: SettingsAction) =
        mutableState.update { it.updateSettings(action) }

    private fun bootstrap() {
        val profile = container.profiles.read()
        if (profile == null) {
            updateConnection { copy(stage = ConnectionStage.ServerSetup) }
            return
        }

        connectedServices = container.services(profile)
        observeCatalog(profile)
        updateConnection {
            copy(
                stage = ConnectionStage.Loading,
                serverAddress = profile.baseUrl,
                allowSelfSigned = profile.allowSelfSigned,
                authMode = profile.authMode,
            )
        }
        viewModelScope.launch {
            val token = container.sessions.readToken(profile.id)
            if (token == null) {
                showLogin(profile.authMode)
                return@launch
            }

            runCatching { connectedServices?.apiClient?.getSession() }
                .onSuccess { session -> synchronizeAndOpen(session?.session?.displayName.orEmpty()) }
                .onFailure { error ->
                    if (error is KoyomiApiException && error.statusCode == 401) {
                        container.sessions.clearToken(profile.id)
                        showLogin(profile.authMode)
                    } else {
                        browseOfflineIfAvailable(error)
                    }
                }
        }
    }

    private fun connectToPendingProfile() {
        val draft = pendingProfile ?: return
        viewModelScope.launch {
            updateConnection { copy(stage = ConnectionStage.ServerSetup, isBusy = true, error = null) }
            val temporaryProfile = draft.copy(id = profileId(draft.baseUrl))
            val services = container.services(temporaryProfile)
            runCatching { services.syncService.negotiate() }
                .onSuccess { compatibility ->
                    val profile = container.profiles.save(
                        baseUrl = draft.baseUrl,
                        allowSelfSigned = draft.allowSelfSigned,
                        authMode = compatibility.authMode,
                    )
                    connectedServices = container.services(profile)
                    observeCatalog(profile)
                    pendingProfile = null
                    showLogin(compatibility.authMode)
                }
                .onFailure { error ->
                    updateConnection {
                        copy(
                            stage = ConnectionStage.ServerSetup,
                            isBusy = false,
                            error = error.userMessage("Could not connect to this Koyomi server."),
                        )
                    }
                }
        }
    }

    private fun observeCatalog(profile: ServerProfile) {
        catalogObservation?.cancel()
        catalogObservation = viewModelScope.launch {
            container.catalogRepository.observe(profile.id).collect { catalog ->
                mutableState.update { current ->
                    val uiCatalog = catalog.toCatalogUiState()
                    current.copy(
                        catalog = uiCatalog,
                        home = catalog.toHomeUiState(),
                        selectedBookId = current.selectedBookId
                            ?.takeIf { selected -> uiCatalog.books.any { it.id == selected } }
                            ?: current.selectedBookId,
                        selectedBookSnapshot = uiCatalog.books
                            .firstOrNull { it.id == current.selectedBookId }
                            ?: current.selectedBookSnapshot
                                ?.takeIf { it.id == current.selectedBookId },
                        settings = current.settings.copy(
                            serverAddress = profile.baseUrl,
                            connectionStatus = if (current.connection.stage == ConnectionStage.Ready) {
                                "Connected"
                            } else {
                                "Configured"
                            },
                            lastSynchronizedAt = catalog.synchronizedAt.orEmpty(),
                        ),
                        connection = current.connection.copy(
                            canBrowseOffline = catalog.books.isNotEmpty(),
                        ),
                    )
                }
            }
        }
    }

    private suspend fun synchronizeAndOpen(displayName: String) {
        val result = runCatching { connectedServices?.syncService?.synchronize() }
        if (result.isSuccess) lastCatalogRefreshAtMillis = System.currentTimeMillis()
        result.exceptionOrNull()?.let { error ->
            Log.e("KoyomiSync", "Catalog synchronization failed", error)
        }
        updateConnection {
            copy(
                stage = ConnectionStage.Ready,
                displayName = displayName,
                isBusy = false,
                error = null,
            )
        }
        mutableState.update {
            it.copy(
                notice = result.exceptionOrNull()?.let { error ->
                    AppNoticeUiState(
                        message = error.userMessage(
                            "Connected · catalog refresh will retry later.",
                        ),
                        canRetry = true,
                    )
                },
                settings = it.settings.copy(connectionStatus = "Connected"),
            )
        }
    }

    private fun showLogin(authMode: String) {
        updateConnection {
            copy(
                stage = ConnectionStage.Login,
                authMode = authMode,
                isBusy = false,
                error = null,
            )
        }
    }

    private fun browseOfflineIfAvailable(error: Throwable) {
        if (state.value.connection.canBrowseOffline) {
            updateConnection { copy(stage = ConnectionStage.Ready, isBusy = false, error = null) }
            showNotice(
                error.userMessage("Offline · showing the latest local catalog"),
                canRetry = true,
            )
        } else {
            updateConnection {
                copy(
                    stage = ConnectionStage.Login,
                    isBusy = false,
                    error = error.userMessage("The server is unavailable."),
                )
            }
        }
    }

    private fun updateConnection(transform: ConnectionUiState.() -> ConnectionUiState) {
        mutableState.update { current -> current.copy(connection = transform(current.connection)) }
    }

    private fun showNotice(message: String, canRetry: Boolean = false) {
        mutableState.update {
            it.copy(notice = AppNoticeUiState(message = message, canRetry = canRetry))
        }
    }
}
