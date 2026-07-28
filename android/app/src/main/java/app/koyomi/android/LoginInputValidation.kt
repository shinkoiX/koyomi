package app.koyomi.android

data class LoginInputErrors(
    val username: String? = null,
    val password: String? = null,
) {
    val hasErrors: Boolean
        get() = username != null || password != null
}

internal fun validateLoginInput(username: String, password: String) = LoginInputErrors(
    username = "Username is required.".takeIf { username.trim().isEmpty() },
    password = "Password is required.".takeIf { password.isEmpty() },
)
