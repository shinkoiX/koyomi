package app.koyomi.android

import android.app.Application
import app.koyomi.android.data.KoyomiAppContainer

class KoyomiApplication : Application() {
    val container by lazy { KoyomiAppContainer(this) }
}
