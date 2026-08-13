package app.koyomi.android

import org.junit.Assert.assertEquals
import org.junit.Test

class OidcCallbackTest {
    @Test
    fun readsTheOneTimeExchangeCodeFromTheAppCallback() {
        assertEquals(
            OidcCallback.ExchangeCode("code with / characters"),
            parseOidcCallback("koyomi://auth?code=code%20with%20%2F%20characters"),
        )
    }

    @Test
    fun rejectsFailedOrUnrelatedCallbacks() {
        assertEquals(OidcCallback.Failed, parseOidcCallback("koyomi://auth?error=oidc_failed"))
        assertEquals(OidcCallback.Failed, parseOidcCallback("other://auth?code=exchange-code"))
        assertEquals(OidcCallback.Failed, parseOidcCallback("not a uri"))
    }
}
