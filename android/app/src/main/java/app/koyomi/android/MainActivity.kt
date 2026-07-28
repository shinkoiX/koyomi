package app.koyomi.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import app.koyomi.core.designsystem.KoyomiTheme
import app.koyomi.feature.home.HomeFixtures
import app.koyomi.feature.home.HomeScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            KoyomiTheme {
                HomeScreen(
                    state = HomeFixtures.populated,
                    onAction = {},
                )
            }
        }
    }
}
