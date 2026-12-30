package app.koyomi.android

import android.app.Application
import android.util.Log
import androidx.core.content.pm.PackageInfoCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.koyomi.android.data.ConnectedServices
import app.koyomi.android.data.ConnectedCoverImageLoader
import app.koyomi.android.data.ServerProfile
import app.koyomi.feature.catalog.CatalogBook
import app.koyomi.feature.settings.SettingsAction
import app.koyomi.feature.settings.SettingsPanel
import app.koyomi.shared.catalog.LocalBook
import app.koyomi.shared.navigation.AppDestination
import app.koyomi.shared.network.AuthSessionDto
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

class KoyomiAppViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as KoyomiApplication).container
    private val readerStartupCoordinator = ReaderStartupCoordinator(container.readerStartupRoute)
    private val packageInfo = application.packageManager.getPackageInfo(application.packageName, 0)
    private val currentVersionCode = PackageInfoCompat.getLongVersionCode(packageInfo)
    private val mutableState = MutableStateFlow(
        AppUiState(
            isStartupReaderResumePending = readerStartupCoordinator.hasPendingReaderResume,
        ).let { state ->
            val appVersion = packageInfo.versionName.orEmpty()
            state.copy(settings = state.settings.copy(appVersion = appVersion))
        },
    )
    val state = mutableState.asStateFlow()

    private val appUpdateClient = GitHubAppUpdateClient()
    private val appUpdateCoordinator = AppUpdateCoordinator(
        scope = viewModelScope,
        currentVersionCode = currentVersionCode,
        fetchLatestRelease = appUpdateClient::fetchLatestRelease,
        downloadApk = { update, onProgress ->
            appUpdateClient.downloadAndVerifyApk(
                update = update,
                targetDirectory = application.cacheDir.resolve("app-updates"),
                onProgress = onProgress,
            )
        },
        installer = AndroidAppUpdateInstaller(application),
        checkFailureMessage = {
            application.getString(R.string.koyomi_update_check_failed)
        },
        downloadFailureMessage = {
            application.getString(R.string.koyomi_update_download_failed)
        },
        installFailureMessage = {
            application.getString(R.string.koyomi_update_install_failed)
        },
        onStateChange = { appUpdate ->
            mutableState.update { it.copy(settings = it.settings.copy(appUpdate = appUpdate)) }
        },
    )

    private val connectionCoordinator = AppConnectionCoordinator(
        scope = viewModelScope,
        container = container,
        connectionState = { state.value.connection },
        updateConnection = ::updateConnection,
        observeCatalog = ::observeCatalog,
        onAuthenticated = ::synchronizeAndOpen,
        onConnectionFailure = ::browseOfflineIfAvailable,
        oidcCallbackFailureMessage = {
            application.getString(R.string.koyomi_unified_sign_in_incomplete)
        },
    )
    val username = connectionCoordinator.username
    val password = connectionCoordinator.password
    private val connectedServices: ConnectedServices?
        get() = connectionCoordinator.services
    internal val coverImageLoader = ConnectedCoverImageLoader(
        apiClient = { connectedServices?.apiClient },
        cacheDirectory = application.cacheDir.resolve("cover-images"),
        requestScope = viewModelScope,
    )
    private var catalogObservation: Job? = null
    private var catalogRefresh: Job? = null
    private var signOutJob: Job? = null
    private var startupSeriesReconcileJob: Job? = null
    private var pendingStartupSeriesReconcileBookId: String? = null
    private var authenticatedSynchronizationInProgress = false
    private var lastCatalogRefreshAtMillis = 0L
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
            checkNotNull(connectedServices).apiClient.getBookChapters(bookId).toBookContent()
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
    private val notificationCoordinator = NotificationCoordinator(
        scope = viewModelScope,
        loadNotifications = {
            checkNotNull(connectedServices).apiClient.getNotifications()
        },
        observeNotificationChanges = { onChanged ->
            checkNotNull(connectedServices).apiClient.observeNotificationChanges(onChanged)
        },
        onStateChange = { notifications ->
            mutableState.update {
                it.copy(settings = it.settings.copy(notifications = notifications))
            }
        },
    )
    private val readerContentCoordinator = createConnectedReaderContentCoordinator(
        scope = viewModelScope,
        connectedServices = { connectedServices },
        snapshotRepository = container.readerSnapshots,
        onProgressProjectionChanged = {
            runCatching {
                checkNotNull(connectedServices).syncService.synchronize()
                if (state.value.destination == AppDestination.BookDetail) {
                    state.value.selectedBookId?.let(bookContentCoordinator::refreshProgress)
                }
            }.onFailure { error ->
                Log.e("KoyomiReader", "Reading progress projection refresh failed", error)
            }
        },
        readerFailureMessage = {
            getApplication<Application>().getString(R.string.koyomi_online_reading_required)
        },
        mangaPageFailureMessage = {
            getApplication<Application>().getString(R.string.koyomi_manga_page_failed)
        },
        onStateChange = { reader ->
            mutableState.update { it.copy(reader = reader) }
        },
    )
    private val readerPreferencesCoordinator = createConnectedReaderPreferencesCoordinator(
        scope = viewModelScope,
        connectedServices = { connectedServices },
        bookAppearanceStore = container.readerBookAppearance,
        failureMessage = { error ->
            Log.w("KoyomiReader", "Reader preference or translation request failed", error)
            error.userMessage(
                getApplication<Application>().getString(R.string.koyomi_could_not_reach_server),
            )
        },
        onStateChange = { preferences ->
            mutableState.update { it.copy(readerPreferences = preferences) }
        },
    )
    internal val readerSeries = ReaderSeriesNavigation(
        services = { connectedServices },
        state = { state.value },
        content = readerContentCoordinator,
        mangaSettings = readerPreferencesCoordinator::mangaSettingsForBook,
        select = { id ->
            mutableState.update { it.selectBook(id) }
            readerStartupCoordinator.readerOpened(id)
            readerPreferencesCoordinator.load(id, checkNotNull(state.value.selectedBookSnapshot).shelfId)
        },
    )
    internal val readerActions = ReaderActions(
        content = readerContentCoordinator,
        preferences = readerPreferencesCoordinator,
        readerState = { state.value.reader },
    )

    init {
        connectionCoordinator.bootstrap()
        viewModelScope.launch { resumeStartupReader() }
        state.value.connection
            .takeIf { it.stage == ConnectionStage.Ready && it.username.isNotEmpty() }
            ?.let { restored ->
                updateSessionSettings(
                    displayName = restored.displayName,
                    username = restored.username,
                )
            }
    }

    fun updateServerAddress(value: String) = connectionCoordinator.updateServerAddress(value)

    fun updateAllowSelfSigned(value: Boolean) =
        connectionCoordinator.updateAllowSelfSigned(value)

    fun updateUsername(value: String) = connectionCoordinator.updateUsername(value)

    fun updatePassword(value: String) = connectionCoordinator.updatePassword(value)

    fun connect() = connectionCoordinator.connect()

    fun confirmSecurityWarning() = connectionCoordinator.confirmSecurityWarning()

    fun dismissSecurityWarning() = connectionCoordinator.dismissSecurityWarning()

    fun login() = connectionCoordinator.login()

    fun beginOidcLogin(): String? = connectionCoordinator.beginOidcLogin()

    fun handleOidcCallback(uri: String) = connectionCoordinator.handleOidcCallback(uri)

    fun handleOidcCanceled() = connectionCoordinator.handleOidcCanceled()

    fun handleOidcBrowserUnavailable() = connectionCoordinator.handleOidcBrowserUnavailable(
        getApplication<Application>().getString(R.string.koyomi_unified_sign_in_unavailable),
    )

    fun browseOffline() {
        updateConnection { copy(stage = ConnectionStage.Ready, isBusy = false, error = null) }
        showNotice(
            getApplication<Application>().getString(R.string.koyomi_offline_catalog),
            canRetry = true,
        )
    }

    fun retrySync() = refreshCatalog(reportSuccess = true)

    fun startForegroundUpdates() {
        notificationCoordinator.startObserving()
        readerActions.refreshCacheSettings()
        readerActions.refreshProgress()
        appUpdateCoordinator.onForegroundResumed()
    }

    fun stopForegroundUpdates() = notificationCoordinator.stopObserving()

    fun refreshCatalog(reportSuccess: Boolean = false) {
        val services = connectedServices ?: return
        if (state.value.connection.stage == ConnectionStage.Ready) {
            notificationCoordinator.load(silent = true)
        }
        if (state.value.connection.stage != ConnectionStage.Ready ||
            connectionCoordinator.isBootstrapInProgress ||
            authenticatedSynchronizationInProgress ||
            catalogRefresh?.isActive == true ||
            (!reportSuccess && System.currentTimeMillis() - lastCatalogRefreshAtMillis < 30_000L)
        ) {
            return
        }
        if (reportSuccess) {
            showNotice(getApplication<Application>().getString(R.string.koyomi_refreshing_library))
        }
        catalogRefresh = viewModelScope.launch {
            runCatching { services.syncService.synchronize() }
                .onSuccess {
                    lastCatalogRefreshAtMillis = System.currentTimeMillis()
                    if (reportSuccess) {
                        showNotice(
                            getApplication<Application>().getString(
                                R.string.koyomi_library_up_to_date,
                            ),
                        )
                    }
                }
                .onFailure { error ->
                    showNotice(
                        error.userMessage(
                            getApplication<Application>().getString(
                                R.string.koyomi_could_not_reach_server,
                            ),
                        ),
                        canRetry = true,
                    )
                }
        }
    }

    fun dismissNotice() = mutableState.update { it.copy(notice = null) }

    fun consumeExternalAuthUrl() = updateConnection { copy(externalAuthUrl = null) }

    fun navigate(destination: AppDestination) {
        leaveReaderIfOpen()
        mutableState.update { it.navigateToPrimary(destination) }
    }

    fun openTransient(destination: AppDestination) {
        leaveReaderIfOpen()
        mutableState.update { it.navigateToTransient(destination) }
    }

    private val seriesHistory = ArrayDeque<String>()

    fun openBook(bookId: String) {
        if (state.value.destination == AppDestination.BookDetail) {
            state.value.selectedBookId?.let(seriesHistory::addLast)
        } else {
            seriesHistory.clear()
        }
        leaveReaderIfOpen()
        mutableState.update { it.selectBook(bookId).navigateToBook(bookId) }
        bookContentCoordinator.load(bookId)
        val book = state.value.catalog.books.firstOrNull { it.id == bookId }
            ?: state.value.selectedBookSnapshot?.takeIf { it.id == bookId }
        if (book != null) {
            val mangaOptions = readerPreferencesCoordinator.mangaRequestOptionsForBook(
                book.id,
                currentScreenWidthDp(),
            )
            readerContentCoordinator.prewarm(book.id, book.type, mangaOptions)
        }
    }

    fun openShelves() = openTransient(AppDestination.Shelves)

    fun openSettings(panel: SettingsPanel) {
        leaveReaderIfOpen()
        mutableState.update { it.navigateToSettings(panel) }
        if (panel == SettingsPanel.Notifications) notificationCoordinator.load()
        if (panel == SettingsPanel.Reading || panel == SettingsPanel.Menu) {
            readerActions.loadGlobalPreferences()
        }
    }

    fun openShelf(shelfId: String) {
        leaveReaderIfOpen()
        mutableState.update { it.navigateToShelf(shelfId) }
    }

    fun openCollection(shelfId: String, collectionId: String) {
        leaveReaderIfOpen()
        mutableState.update { it.navigateToCollection(shelfId, collectionId) }
    }

    fun continueReading(bookId: String) {
        mutableState.update { it.selectBook(bookId) }
        openReader()
    }

    fun loadSeries(bookId: String) {
        if (state.value.bookContent.bookId != bookId) bookContentCoordinator.load(bookId)
    }

    fun openVolume(bookId: String, volumeId: String) {
        seriesHistory.clear()
        bookContentCoordinator.openVolume(volumeId)
        mutableState.update { it.selectBook(bookId).navigateToBook(bookId) }
    }

    fun selectVolume(id: String) = bookContentCoordinator.selectVolume(id)

    fun retryBookContent() = bookContentCoordinator.retry()

    fun openReader(chapterId: String? = null) {
        val selectedId = state.value.selectedBookId ?: return
        val selectedBook = state.value.catalog.books.firstOrNull { it.id == selectedId }
            ?: state.value.selectedBookSnapshot
            ?: return
        openReader(selectedBook, chapterId)
    }

    fun openEntry(entry: app.koyomi.feature.catalog.CatalogEntry) {
        val selected = state.value.selectedBookSnapshot ?: return
        openReader(selected, entry.chapterId, entry)
    }

    fun switchReaderSeriesBook(targetBookId: String) {
        val currentBookId = state.value.reader.request?.bookId ?: state.value.selectedBookId
        if (targetBookId.isBlank() || targetBookId == currentBookId) return
        val knownBook = state.value.catalog.books.firstOrNull { it.id == targetBookId }
        val bookType = knownBook?.type ?: state.value.reader.request?.bookType ?: return
        val shelfId = knownBook?.shelfId ?: state.value.readerPreferences.shelfId
        cancelStartupSeriesReconcile()
        val mangaOptions = readerPreferencesCoordinator.mangaRequestOptionsForBook(
            targetBookId,
            currentScreenWidthDp(),
        )
        readerStartupCoordinator.readerOpened(targetBookId)
        mutableState.update { current ->
            val updated = if (knownBook != null) current.selectBook(targetBookId) else current
            updated.copy(
                isStartupReaderResumePending = false,
                isStartupResumedReader = false,
            )
        }
        if (shelfId != null) {
            readerPreferencesCoordinator.load(targetBookId, shelfId)
        }
        readerContentCoordinator.open(
            bookId = targetBookId,
            bookType = bookType,
            contentId = null,
            mangaOptions = mangaOptions,
        )
    }

    private fun openReader(
        selectedBook: CatalogBook,
        chapterId: String?,
        entry: app.koyomi.feature.catalog.CatalogEntry? = null,
        fromStartupResume: Boolean = false,
    ) {
        if (!fromStartupResume) {
            cancelStartupSeriesReconcile()
        }
        val mangaOptions = readerPreferencesCoordinator.mangaRequestOptionsForBook(
            selectedBook.id,
            currentScreenWidthDp(),
        )
        readerStartupCoordinator.readerOpened(selectedBook.id)
        mutableState.update { current ->
            current.copy(
                isStartupReaderResumePending = false,
                isStartupResumedReader = fromStartupResume,
            ).navigateToReader(readerDestination(selectedBook.type))
        }
        readerPreferencesCoordinator.load(selectedBook.id, selectedBook.shelfId)
        readerContentCoordinator.open(
            bookId = selectedBook.id,
            bookType = selectedBook.type,
            contentId = chapterId,
            mangaOptions = mangaOptions,
            entry = entry,
        )
    }

    private fun currentScreenWidthDp(): Float =
        getApplication<Application>().resources.configuration.screenWidthDp
            .takeIf { it > 0 }
            ?.toFloat()
            ?: 0f

    fun closeReader() {
        readerSeries.clear()
        goBack()
    }

    fun goBack() {
        val leaving = state.value.destination
        if ((leaving == AppDestination.EpubReader || leaving == AppDestination.MangaReader) && readerSeries.back()) return
        if (leaving == AppDestination.BookDetail && bookContentCoordinator.previousVolume()) return
        leaveReaderIfOpen()
        mutableState.update(AppUiState::navigateBack)
        if (state.value.destination == AppDestination.BookDetail) {
            if (leaving == AppDestination.BookDetail) {
                seriesHistory.removeLastOrNull()?.let { id ->
                    if (state.value.catalog.books.any { it.id == id }) mutableState.update { it.selectBook(id) }
                }
            }
            state.value.selectedBookId?.let(bookContentCoordinator::load)
        }
    }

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

    fun updateSettings(action: SettingsAction) {
        if (readerActions.handleSettingsAction(action)) return
        when (action) {
            is SettingsAction.OpenPanel -> openSettings(action.panel)
            SettingsAction.CheckForAppUpdate -> appUpdateCoordinator.checkForUpdates()
            SettingsAction.DownloadAndInstallAppUpdate -> appUpdateCoordinator.downloadAndInstall()
            SettingsAction.OpenInstallPermissionSettings ->
                appUpdateCoordinator.openInstallPermissionSettings()
            SettingsAction.LoadNotifications -> notificationCoordinator.load()
            SettingsAction.SignOut -> signOut()
            else -> mutableState.update { it.updateSettings(action) }
        }
    }

    fun signOut() {
        val services = connectedServices ?: return
        if (signOutJob?.isActive == true) return
        signOutJob = viewModelScope.launch {
            readerSeries.clear()
            readerStartupCoordinator.readerClosed()
            readerContentCoordinator.flushProgress()
            container.readerSnapshots.clear()
            container.readerBookAppearance.clearEffectiveEpub()
            container.readerBookAppearance.clearEffectiveManga()
            val externalAuthUrl = runCatching { services.apiClient.logout() }
                .getOrNull()
                ?.redirectTo
                ?.takeIf {
                    it.startsWith("https://", ignoreCase = true) ||
                        it.startsWith("http://", ignoreCase = true)
                }
            container.sessions.clear(services.profile.id)
            connectionCoordinator.clearPassword()
            notificationCoordinator.reset()
            readerContentCoordinator.reset()
            mutableState.update { current ->
                current.copy(
                    destination = AppDestination.Home,
                    backStack = emptyList(),
                    selectedBookId = null,
                    selectedBookSnapshot = null,
                    settings = current.settings.copy(
                        activePanel = SettingsPanel.User,
                        displayName = "",
                        username = "",
                        connectionStatus = getApplication<Application>().getString(
                            R.string.koyomi_configured,
                        ),
                    ),
                )
            }
            connectionCoordinator.showLogin(services.profile.authMode)
            externalAuthUrl?.let { url ->
                updateConnection { copy(externalAuthUrl = url) }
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
                                getApplication<Application>().getString(R.string.koyomi_connected)
                            } else {
                                getApplication<Application>().getString(R.string.koyomi_configured)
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

    private suspend fun synchronizeAndOpen(session: AuthSessionDto) {
        authenticatedSynchronizationInProgress = true
        updateAuthenticatedSession(session)
        val result = runCatching { connectedServices?.syncService?.synchronize() }
        if (result.isSuccess) lastCatalogRefreshAtMillis = System.currentTimeMillis()
        result.exceptionOrNull()?.let { error ->
            Log.e("KoyomiSync", "Catalog synchronization failed", error)
        }
        authenticatedSynchronizationInProgress = false
        if (readerStartupCoordinator.hasPendingReaderResume) {
            resumeStartupReader()
        } else {
            pendingStartupSeriesReconcileBookId?.let(::launchStartupSeriesReconcile)
        }
        mutableState.update { current ->
            current.copy(
                notice = result.exceptionOrNull()?.let { error ->
                    AppNoticeUiState(
                        message = error.userMessage(
                            getApplication<Application>().getString(
                                R.string.koyomi_connected_refresh_later,
                            ),
                        ),
                        canRetry = true,
                    )
                },
            )
        }
    }

    private fun updateAuthenticatedSession(session: AuthSessionDto) {
        updateConnection {
            copy(
                stage = ConnectionStage.Ready,
                displayName = session.displayName,
                username = session.username,
                isBusy = false,
                error = null,
            )
        }
        updateSessionSettings(
            displayName = session.displayName,
            username = session.username,
        )
    }

    private fun updateSessionSettings(displayName: String, username: String) {
        mutableState.update {
            it.copy(
                settings = it.settings.copy(
                    displayName = displayName,
                    username = username,
                    connectionStatus = getApplication<Application>().getString(
                        R.string.koyomi_connected,
                    ),
                ),
            )
        }
    }

    private suspend fun resumeStartupReader() {
        val peekedBookId = readerStartupCoordinator.peekBookIdToResume()
        if (peekedBookId == null) {
            completeStartupReaderResume()
            return
        }
        val services = connectedServices
        if (services == null) {
            completeStartupReaderResume()
            return
        }
        val bookId = readerStartupCoordinator.resolveBookIdToResume()
        if (bookId == null) {
            completeStartupReaderResume()
            return
        }
        val book = container.catalogRepository.getBook(services.profile.id, bookId)
            ?.toCatalogBook()
        if (book == null) {
            readerStartupCoordinator.readerClosed()
            completeStartupReaderResume()
            return
        }
        mutableState.update {
            it.copy(
                selectedBookId = book.id,
                selectedBookSnapshot = book,
            )
        }
        openReader(book, chapterId = null, fromStartupResume = true)
        pendingStartupSeriesReconcileBookId = book.id
        launchStartupSeriesReconcile(book.id)
    }

    private fun launchStartupSeriesReconcile(bookId: String) {
        if (startupSeriesReconcileJob?.isActive == true) return
        val services = connectedServices ?: return
        startupSeriesReconcileJob = viewModelScope.launch {
            val target = runCatching {
                services.apiClient.getSeriesResumeTarget(bookId)
            }.getOrNull() ?: return@launch

            if (pendingStartupSeriesReconcileBookId != bookId) return@launch
            pendingStartupSeriesReconcileBookId = null

            val currentDestination = state.value.destination
            val stillReadingSameBook =
                (currentDestination == AppDestination.EpubReader ||
                    currentDestination == AppDestination.MangaReader) &&
                    state.value.reader.request?.bookId == bookId
            if (!target.changed || !stillReadingSameBook) return@launch

            var targetBook = container.catalogRepository
                .getBook(services.profile.id, target.targetBookId)
                ?.toCatalogBook()
            if (targetBook == null) {
                runCatching { services.syncService.synchronize() }
                targetBook = container.catalogRepository
                    .getBook(services.profile.id, target.targetBookId)
                    ?.toCatalogBook()
            }
            val resolvedBook = targetBook ?: return@launch
            if (state.value.reader.request?.bookId != bookId) return@launch

            mutableState.update {
                it.copy(
                    selectedBookId = resolvedBook.id,
                    selectedBookSnapshot = resolvedBook,
                )
            }
            openReader(resolvedBook, chapterId = null, fromStartupResume = true)
        }
    }

    private fun cancelStartupSeriesReconcile() {
        pendingStartupSeriesReconcileBookId = null
        startupSeriesReconcileJob?.cancel()
        startupSeriesReconcileJob = null
    }

    private fun completeStartupReaderResume() {
        mutableState.update { it.copy(isStartupReaderResumePending = false) }
    }

    private fun leaveReaderIfOpen() {
        if (state.value.destination != AppDestination.EpubReader &&
            state.value.destination != AppDestination.MangaReader
        ) {
            return
        }
        cancelStartupSeriesReconcile()
        readerSeries.clear()
        readerPreferencesCoordinator.clearTranslations()
        readerStartupCoordinator.readerClosed()
        readerContentCoordinator.reset()
        mutableState.update { it.copy(isStartupResumedReader = false) }
    }

    private fun browseOfflineIfAvailable(error: Throwable) {
        if (state.value.connection.canBrowseOffline) {
            updateConnection { copy(stage = ConnectionStage.Ready, isBusy = false, error = null) }
            showNotice(
                error.userMessage(
                    getApplication<Application>().getString(R.string.koyomi_offline_catalog),
                ),
                canRetry = true,
            )
        } else {
            updateConnection {
                copy(
                    stage = ConnectionStage.Login,
                    isBusy = false,
                    error = error.userMessage(
                        getApplication<Application>().getString(
                            R.string.koyomi_server_unavailable,
                        ),
                    ),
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
