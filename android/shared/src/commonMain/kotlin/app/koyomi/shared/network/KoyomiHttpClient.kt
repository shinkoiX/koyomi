package app.koyomi.shared.network

import io.ktor.client.HttpClient
import io.ktor.client.HttpClientConfig
import io.ktor.client.engine.HttpClientEngine
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.plugins.sse.SSE
import io.ktor.serialization.kotlinx.json.json
import kotlinx.serialization.json.Json

fun createKoyomiHttpClient(engine: HttpClientEngine): HttpClient =
    HttpClient(engine) {
        configureKoyomiClient()
    }

fun HttpClientConfig<*>.configureKoyomiClient() {
    expectSuccess = false
    install(SSE)
    install(ContentNegotiation) {
        json(
            Json {
                ignoreUnknownKeys = true
                explicitNulls = false
            },
        )
    }
}
