package app.koyomi.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LoginInputValidationTest {
    @Test
    fun reportsEachRequiredFieldAfterSubmission() {
        val errors = validateLoginInput("   ", "")

        assertTrue(errors.hasErrors)
        assertEquals("Username is required.", errors.username)
        assertEquals("Password is required.", errors.password)
    }

    @Test
    fun acceptsTrimmedUsernameAndPasswordInput() {
        val errors = validateLoginInput(" reader ", "password")

        assertFalse(errors.hasErrors)
        assertNull(errors.username)
        assertNull(errors.password)
    }
}
