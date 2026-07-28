package app.koyomi.android

import app.koyomi.feature.settings.NotificationsUiState
import app.koyomi.shared.network.NotificationDto
import app.koyomi.shared.network.NotificationsDto
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.awaitCancellation
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NotificationCoordinatorTest {
    @Test
    fun loadsTheUnreadInbox() {
        var state = NotificationsUiState()
        val coordinator = coordinator(
            loadNotifications = {
                NotificationsDto(listOf(notification()), unreadCount = 1)
            },
            onStateChange = { state = it },
        )

        coordinator.load()

        assertEquals(1, state.unreadCount)
        assertEquals("Shelf scan completed", state.notifications.single().title)
        assertFalse(state.isLoading)
    }

    @Test
    fun preservesTheInboxWhenRefreshFails() {
        var shouldFail = false
        var state = NotificationsUiState()
        val coordinator = coordinator(
            loadNotifications = {
                if (shouldFail) error("offline")
                NotificationsDto(listOf(notification()), unreadCount = 1)
            },
            onStateChange = { state = it },
        )

        coordinator.load()
        shouldFail = true
        coordinator.load()

        assertEquals(1, state.notifications.size)
        assertEquals("Failed to load notifications.", state.errorMessage)
    }

    @Test
    fun resetClearsNotificationsAndUnreadCount() {
        var state = NotificationsUiState()
        val coordinator = coordinator(
            loadNotifications = {
                NotificationsDto(listOf(notification()), unreadCount = 1)
            },
            onStateChange = { state = it },
        )

        coordinator.load()
        coordinator.reset()

        assertTrue(state.notifications.isEmpty())
        assertEquals(0, state.unreadCount)
    }

    @Test
    fun foregroundEventRefreshesTheInbox() {
        var loadCount = 0
        val coordinator = NotificationCoordinator(
            scope = CoroutineScope(Dispatchers.Unconfined),
            loadNotifications = {
                loadCount += 1
                NotificationsDto(listOf(notification()), unreadCount = 1)
            },
            observeNotificationChanges = { onChanged ->
                onChanged()
                awaitCancellation()
            },
            onStateChange = {},
        )

        coordinator.startObserving()
        coordinator.stopObserving()

        assertEquals(1, loadCount)
    }

    private fun coordinator(
        loadNotifications: suspend () -> NotificationsDto,
        onStateChange: (NotificationsUiState) -> Unit,
    ) = NotificationCoordinator(
        scope = CoroutineScope(Dispatchers.Unconfined),
        loadNotifications = loadNotifications,
        observeNotificationChanges = { awaitCancellation() },
        onStateChange = onStateChange,
    )

    private fun notification() = NotificationDto(
        id = "notification-1",
        type = "shelf-scan",
        severity = "success",
        title = "Shelf scan completed",
        message = "Imported 3 books.",
        readAt = "",
        createdAt = "2026-07-28T06:30:00Z",
        expiresAt = "2026-08-27T06:30:00Z",
    )
}
