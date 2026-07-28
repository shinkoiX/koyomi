package app.koyomi.android

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import app.koyomi.core.designsystem.KoyomiTheme

class MainActivity : ComponentActivity() {
    private var authCallbackUri by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        authCallbackUri = intent.dataString
        enableEdgeToEdge()
        setContent {
            KoyomiTheme {
                KoyomiApp(
                    authCallbackUri = authCallbackUri,
                    onAuthCallbackConsumed = { authCallbackUri = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        authCallbackUri = intent.dataString
    }
}
