package app.koyomi.android.data

import android.content.Context
import app.cash.sqldelight.driver.android.AndroidSqliteDriver
import app.koyomi.android.ReaderSnapshotRepository
import app.koyomi.shared.catalog.CatalogRepository
import app.koyomi.shared.database.KoyomiDatabase
import app.koyomi.shared.network.KoyomiApiClient
import app.koyomi.shared.sync.CatalogSyncService
import io.ktor.client.HttpClient
import kotlinx.coroutines.Dispatchers

class KoyomiAppContainer(context: Context) {
    val profiles = ServerProfileStore(context)
    val sessions = KeystoreSessionStore(context)
    val readerBookAppearance = ReaderBookAppearanceStore(context)
    internal val readerStartupRoute: ReaderStartupRouteStore =
        PreferencesReaderStartupRouteStore(context)
    internal val readerSnapshots: ReaderSnapshotRepository =
        FileReaderSnapshotRepository(context)
    val catalogRepository = CatalogRepository(
        database = KoyomiDatabase(
            AndroidSqliteDriver(
                schema = KoyomiDatabase.Schema,
                context = context,
                name = "koyomi.db",
            ),
        ),
        dispatcher = Dispatchers.IO,
    )

    private var activeHttpClient: HttpClient? = null

    fun services(profile: ServerProfile): ConnectedServices {
        activeHttpClient?.close()
        val httpClient = AndroidHttpClientFactory.create(profile.allowSelfSigned)
        activeHttpClient = httpClient
        val apiClient = KoyomiApiClient(
            httpClient = httpClient,
            serverUrl = profile.baseUrl,
            accessToken = { sessions.readToken(profile.id) },
        )
        return ConnectedServices(
            profile = profile,
            apiClient = apiClient,
            syncService = CatalogSyncService(apiClient, catalogRepository, profile.id),
        )
    }
}

data class ConnectedServices(
    val profile: ServerProfile,
    val apiClient: KoyomiApiClient,
    val syncService: CatalogSyncService,
)
