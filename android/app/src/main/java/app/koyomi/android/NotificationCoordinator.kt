package app.koyomi.android

import app.koyomi.feature.settings.NotificationsUiState
import app.koyomi.feature.settings.SettingsNotification
import app.koyomi.shared.network.NotificationDto
import app.koyomi.shared.network.NotificationsDto
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

internal class NotificationCoordinator(
    private val scope: CoroutineScope,
    private val loadNotifications: suspend () -> NotificationsDto,
    private val observeNotificationChanges: suspend (suspend () -> Unit) -> Unit,
    private val onStateChange: (NotificationsUiState) -> Unit,
) {
    private var state = NotificationsUiState()
    private var loadJob: Job? = null
    private var eventJob: Job? = null

    fun load(silent: Boolean = false) {
        if (loadJob?.isActive == true) return
        if (!silent) updateState { copy(isLoading = true, errorMessage = null) }
        loadJob = scope.launch {
            try {
                val payload = loadNotifications()
                updateState {
                    copy(
                        notifications = payload.notifications.map(NotificationDto::toSettingsNotification),
                        unreadCount = payload.unreadCount,
                        isLoading = false,
                        errorMessage = null,
                    )
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                updateState {
                    copy(
                        isLoading = false,
                        errorMessage = error.userMessage("Failed to load notifications."),
                    )
                }
            }
        }
    }

    fun reset() {
        loadJob?.cancel()
        stopObserving()
        state = NotificationsUiState()
        onStateChange(state)
    }

    fun startObserving() {
        if (eventJob?.isActive == true) return
        eventJob = scope.launch {
            while (isActive) {
                try {
                    observeNotificationChanges {
                        load(silent = true)
                    }
                } catch (error: CancellationException) {
                    throw error
                } catch (_: Exception) {
                    delay(5_000)
                }
            }
        }
    }

    fun stopObserving() {
        eventJob?.cancel()
        eventJob = null
    }

    private fun updateState(transform: NotificationsUiState.() -> NotificationsUiState) {
        state = transform(state)
        onStateChange(state)
    }
}

private fun NotificationDto.toSettingsNotification() = SettingsNotification(
    id = id,
    type = type,
    severity = severity,
    title = title,
    message = message,
    readAt = readAt,
    createdAt = createdAt,
)
