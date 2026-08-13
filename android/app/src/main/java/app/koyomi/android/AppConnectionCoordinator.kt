package app.koyomi.android

import app.koyomi.android.data.ConnectedServices
import app.koyomi.android.data.KoyomiAppContainer
import app.koyomi.android.data.ServerProfile
import app.koyomi.shared.network.AuthSessionDto
import app.koyomi.shared.network.KoyomiApiException
import app.koyomi.shared.network.normalizeServerUrl
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

internal class AppConnectionCoordinator(
    private val scope: CoroutineScope,
    private val container: KoyomiAppContainer,
    private val connectionState: () -> ConnectionUiState,
    private val updateConnection: (ConnectionUiState.() -> ConnectionUiState) -> Unit,
    private val observeCatalog: (ServerProfile) -> Unit,
    private val onAuthenticated: suspend (AuthSessionDto) -> Unit,
    private val onConnectionFailure: (Throwable) -> Unit,
    private val oidcCallbackFailureMessage: () -> String,
) {
    private val mutableUsername = MutableStateFlow("")
    val username = mutableUsername.asStateFlow()
    private val mutablePassword = MutableStateFlow("")
    val password = mutablePassword.asStateFlow()

    var services: ConnectedServices? = null
        private set
    private var pendingProfile: ServerProfile? = null
    var isBootstrapInProgress = false
        private set

    fun updateServerAddress(value: String) = updateConnection {
        copy(serverAddress = value, error = null)
    }

    fun updateAllowSelfSigned(value: Boolean) = updateConnection {
        copy(allowSelfSigned = value, error = null)
    }

    fun updateUsername(value: String) {
        mutableUsername.value = value
        updateConnection { copy(usernameError = null, error = null) }
    }

    fun updatePassword(value: String) {
        mutablePassword.value = value
        updateConnection { copy(passwordError = null, error = null) }
    }

    fun connect() {
        val connection = connectionState()
        pendingProfile = ServerProfile(
            id = "",
            baseUrl = normalizeServerUrl(connection.serverAddress),
            allowSelfSigned = connection.allowSelfSigned,
        )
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
        val connected = services ?: return
        val errors = validateLoginInput(mutableUsername.value, mutablePassword.value)
        updateConnection {
            copy(
                usernameError = errors.username,
                passwordError = errors.password,
                error = null,
            )
        }
        if (errors.hasErrors) return
        scope.launch {
            updateConnection { copy(isBusy = true, error = null) }
            runCatching {
                connected.apiClient.login(mutableUsername.value.trim(), mutablePassword.value)
            }.onSuccess { auth ->
                container.sessions.save(
                    serverId = connected.profile.id,
                    token = auth.accessToken,
                    session = auth.session,
                )
                mutablePassword.value = ""
                onAuthenticated(auth.session)
            }.onFailure { error ->
                updateConnection {
                    copy(isBusy = false, error = error.userMessage("Sign-in failed."))
                }
            }
        }
    }

    fun beginOidcLogin(): String? = services?.apiClient?.oidcLoginUrl()?.also {
        updateConnection { copy(isBusy = true, error = null) }
    }

    fun handleOidcCallback(uri: String) {
        val callback = parseOidcCallback(uri)
        if (callback !is OidcCallback.ExchangeCode) {
            updateConnection {
                copy(isBusy = false, error = oidcCallbackFailureMessage())
            }
            return
        }
        val connected = services ?: return
        scope.launch {
            updateConnection { copy(isBusy = true, error = null) }
            runCatching { connected.apiClient.exchangeOidcCode(callback.value) }
                .onSuccess { auth ->
                    container.sessions.save(
                        serverId = connected.profile.id,
                        token = auth.accessToken,
                        session = auth.session,
                    )
                    onAuthenticated(auth.session)
                }
                .onFailure { error ->
                    updateConnection {
                        copy(isBusy = false, error = error.userMessage("Browser sign-in failed."))
                    }
                }
        }
    }

    fun handleOidcCanceled() {
        updateConnection { copy(isBusy = false) }
    }

    fun handleOidcBrowserUnavailable(message: String) {
        updateConnection { copy(isBusy = false, error = message) }
    }

    fun bootstrap() {
        val profile = container.profiles.read()
        if (profile == null) {
            updateConnection { copy(stage = ConnectionStage.ServerSetup) }
            return
        }

        services = container.services(profile)
        observeCatalog(profile)
        val token = container.sessions.readToken(profile.id)
        val cachedSession = token?.let { container.sessions.readSession(profile.id) }
        updateConnection {
            restore(
                profile = profile,
                hasStoredToken = token != null,
                session = cachedSession,
            )
        }
        isBootstrapInProgress = token != null
        scope.launch {
            try {
                if (token == null) {
                    showLogin(profile.authMode)
                    return@launch
                }

                runCatching { checkNotNull(services).apiClient.getSession() }
                    .onSuccess { response ->
                        container.sessions.updateSession(profile.id, response.session)
                        onAuthenticated(response.session)
                    }
                    .onFailure { error ->
                        if (error is KoyomiApiException && error.statusCode == 401) {
                            container.sessions.clear(profile.id)
                            showLogin(profile.authMode)
                        } else {
                            onConnectionFailure(error)
                        }
                    }
            } finally {
                isBootstrapInProgress = false
            }
        }
    }

    fun showLogin(authMode: String) {
        updateConnection {
            copy(
                stage = ConnectionStage.Login,
                authMode = authMode,
                isBusy = false,
                error = null,
                usernameError = null,
                passwordError = null,
            )
        }
    }

    fun clearPassword() {
        mutablePassword.value = ""
    }

    private fun connectToPendingProfile() {
        val draft = pendingProfile ?: return
        scope.launch {
            updateConnection { copy(stage = ConnectionStage.ServerSetup, isBusy = true, error = null) }
            val temporaryProfile = draft.copy(id = profileId(draft.baseUrl))
            val pendingServices = container.services(temporaryProfile)
            runCatching { pendingServices.syncService.negotiate() }
                .onSuccess { compatibility ->
                    val profile = container.profiles.save(
                        baseUrl = draft.baseUrl,
                        allowSelfSigned = draft.allowSelfSigned,
                        authMode = compatibility.authMode,
                    )
                    services = container.services(profile)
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
}
