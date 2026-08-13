package app.koyomi.android

import android.content.ActivityNotFoundException
import android.net.Uri
import androidx.activity.ComponentActivity
import androidx.browser.auth.AuthTabIntent

internal class OidcAuthTabLauncher(
    activity: ComponentActivity,
    private val onCallback: (String) -> Unit,
    private val onCanceled: () -> Unit,
    private val onUnavailable: () -> Unit,
) {
    private val launcher = AuthTabIntent.registerActivityResultLauncher(activity) { result ->
        when (result.resultCode) {
            AuthTabIntent.RESULT_OK -> onCallback(checkNotNull(result.resultUri).toString())
            AuthTabIntent.RESULT_CANCELED -> onCanceled()
            else -> onUnavailable()
        }
    }

    fun launch(url: String) {
        try {
            AuthTabIntent.Builder()
                .build()
                .launch(launcher, Uri.parse(url), callbackScheme)
        } catch (_: ActivityNotFoundException) {
            onUnavailable()
        }
    }

    private companion object {
        const val callbackScheme = "koyomi"
    }
}
