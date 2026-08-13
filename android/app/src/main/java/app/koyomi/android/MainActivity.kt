package app.koyomi.android

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import app.koyomi.core.designsystem.KoyomiTheme

class MainActivity : ComponentActivity() {
    private val viewModel by viewModels<KoyomiAppViewModel>()
    private val oidcAuthTab = OidcAuthTabLauncher(
        activity = this,
        onCallback = { viewModel.handleOidcCallback(it) },
        onCanceled = { viewModel.handleOidcCanceled() },
        onUnavailable = { viewModel.handleOidcBrowserUnavailable() },
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleAuthCallback(intent)
        enableEdgeToEdge()
        setContent {
            KoyomiTheme {
                KoyomiApp(
                    onLaunchOidc = oidcAuthTab::launch,
                    viewModel = viewModel,
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleAuthCallback(intent)
    }

    private fun handleAuthCallback(intent: Intent) {
        intent.dataString?.let(viewModel::handleOidcCallback)
    }
}
