package app.koyomi.android

import app.koyomi.android.data.ServerProfile
import app.koyomi.shared.network.AuthSessionDto
import org.junit.Assert.assertEquals
import org.junit.Test

class ConnectionUiStateTest {
    private val profile = ServerProfile(
        id = "server-1",
        baseUrl = "https://example.invalid",
        allowSelfSigned = false,
        authMode = "password",
    )

    @Test
    fun restoresCachedSessionWithoutBlockingTheAppShell() {
        val restored = ConnectionUiState().restore(
            profile = profile,
            hasStoredToken = true,
            session = session(),
        )

        assertEquals(ConnectionStage.Ready, restored.stage)
        assertEquals("Reader", restored.displayName)
        assertEquals("reader", restored.username)
    }

    @Test
    fun restoresAppShellFromStoredTokenWhileSessionSummaryIsMigrated() {
        val restored = ConnectionUiState().restore(
            profile = profile,
            hasStoredToken = true,
            session = null,
        )

        assertEquals(ConnectionStage.Ready, restored.stage)
    }

    @Test
    fun keepsBlockingWithoutStoredCredentials() {
        val restored = ConnectionUiState().restore(
            profile = profile,
            hasStoredToken = false,
            session = null,
        )

        assertEquals(ConnectionStage.Loading, restored.stage)
    }

    private fun session() = AuthSessionDto(
        displayName = "Reader",
        expiresAt = "2026-08-01T00:00:00.000Z",
        issuedAt = "2026-07-29T00:00:00.000Z",
        signedInAt = "2026-07-29T00:00:00.000Z",
        username = "reader",
    )
}
