package app.koyomi.shared.network

import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderAppearanceSettings
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderCacheSettings
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.ReaderTranslationEvent
import app.koyomi.shared.reader.ReaderTranslationRequest
import app.koyomi.shared.reader.TranslationSettingsStatus
import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.plugins.onDownload
import io.ktor.client.plugins.sse.sse
import io.ktor.client.request.bearerAuth
import io.ktor.client.request.delete
import io.ktor.client.request.get
import io.ktor.client.request.post
import io.ktor.client.request.put
import io.ktor.client.request.setBody
import io.ktor.client.statement.HttpResponse
import io.ktor.client.statement.bodyAsBytes
import io.ktor.http.ContentType
import io.ktor.http.HttpMethod
import io.ktor.http.HttpStatusCode
import io.ktor.http.contentType
import io.ktor.http.encodeURLParameter
import kotlinx.coroutines.flow.collect
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

class KoyomiApiException(
    val statusCode: Int,
    message: String,
) : Exception(message)

class KoyomiApiClient(
    private val httpClient: HttpClient,
    serverUrl: String,
    private val accessToken: () -> String?,
) {
    val baseUrl = normalizeServerUrl(serverUrl)

    suspend fun getCompatibility(): CompatibilityDto =
        httpClient.get(url("/api/mobile/compatibility")).checkedBody()

    suspend fun login(username: String, password: String): MobileAuthDto =
        httpClient.post(url("/api/mobile/auth/login")) {
            contentType(ContentType.Application.Json)
            setBody(LoginRequest(username, password))
        }.checkedBody()

    suspend fun exchangeOidcCode(code: String): MobileAuthDto =
        httpClient.post(url("/api/mobile/auth/oidc/exchange")) {
            contentType(ContentType.Application.Json)
            setBody(OidcExchangeRequest(code))
        }.checkedBody()

    suspend fun getSession(): AuthSessionEnvelopeDto =
        authorizedGet("/api/auth/session").checkedBody()

    suspend fun logout(): LogoutDto? {
        val response = authorizedDelete("/api/auth/session")
        response.requireSuccess()
        return if (response.status == HttpStatusCode.NoContent) null else response.body()
    }

    suspend fun getNotifications(): NotificationsDto =
        authorizedGet("/api/notifications").checkedBody()

    suspend fun observeNotificationChanges(onChanged: suspend () -> Unit) {
        httpClient.sse(
            urlString = url("/api/notifications/events"),
            request = {
                accessToken()?.let(::bearerAuth)
            },
        ) {
            incoming.collect { event ->
                if (event.event == "notifications-changed") onChanged()
            }
        }
    }

    suspend fun getCatalog(): LibraryCatalogDto =
        authorizedGet("/api/catalog").checkedBody()

    suspend fun getCurrentReadingBook(): CurrentReadingBookDto? =
        authorizedGet("/api/catalog/current-reading").checkedBody()

    suspend fun setFavorite(bookId: String, favorite: Boolean) {
        val path = "/api/books/$bookId/favorite"
        val response = if (favorite) {
            httpClient.put(url(path)) { accessToken()?.let(::bearerAuth) }
        } else {
            authorizedDelete(path)
        }
        response.requireSuccess()
    }

    suspend fun setCompleted(bookId: String, completed: Boolean) {
        val path = "/api/books/$bookId/completion"
        val response = if (completed) {
            httpClient.put(url(path)) { accessToken()?.let(::bearerAuth) }
        } else {
            authorizedDelete(path)
        }
        response.requireSuccess()
    }

    suspend fun setMangaVolumeCompleted(
        bookId: String,
        volumeId: String,
        completed: Boolean,
        through: Boolean,
    ) {
        val path = "/api/books/$bookId/manga/volumes/${volumeId.encodeURLParameter()}/completion"
        val request = MangaVolumeCompletionRequest(
            scope = if (through) "through" else "volume",
        )
        val response = if (completed) {
            httpClient.put(url(path)) {
                accessToken()?.let(::bearerAuth)
                contentType(ContentType.Application.Json)
                setBody(request)
            }
        } else {
            httpClient.delete(url(path)) {
                accessToken()?.let(::bearerAuth)
                contentType(ContentType.Application.Json)
                setBody(request)
            }
        }
        response.requireSuccess()
    }

    suspend fun getNextSeriesBook(bookId: String): NextSeriesBookDto? =
        authorizedGet("/api/books/$bookId/next-book").checkedBody()

    suspend fun getPreviousSeriesBook(bookId: String): NextSeriesBookDto? =
        authorizedGet("/api/books/$bookId/previous-book").checkedBody()

    suspend fun getSeriesResumeTarget(bookId: String): SeriesResumeTargetDto =
        authorizedGet("/api/books/$bookId/resume-target").checkedBody()

    suspend fun getBookChapters(bookId: String): BookChaptersDto =
        authorizedGet("/api/books/$bookId/chapters").checkedBody()

    suspend fun getEpubReader(bookId: String, chapterId: String? = null): EpubReaderDto =
        authorizedGet(
            "/api/books/$bookId/reader" +
                (chapterId?.let { "?chapter=${it.encodeURLParameter()}" } ?: ""),
        ).checkedBody()

    suspend fun getEpubReaderChapters(
        bookId: String,
        chapterIds: List<String>,
    ): EpubReaderChaptersDto =
        httpClient.post(url("/api/books/$bookId/reader/chapters")) {
            accessToken()?.let(::bearerAuth)
            contentType(ContentType.Application.Json)
            setBody(ReaderChapterBatchRequestDto(chapterIds))
        }.checkedBody()

    suspend fun getMangaReader(
        bookId: String,
        volumeId: String? = null,
        options: MangaReaderRequestOptions = MangaReaderRequestOptions(
            pageLayout = MangaResolvedPageLayout.Single,
            readingDirection = MangaReadingDirection.RightToLeft,
            includeCoverInDoublePage = false,
        ),
    ): MangaReaderDto =
        authorizedGet(
            "/api/books/$bookId/manga/reader?pageLayout=${options.pageLayout.apiValue()}" +
                "&pageTurnDirection=${options.readingDirection.apiValue()}" +
                "&doublePageIncludesCover=${options.includeCoverInDoublePage}" +
                (volumeId?.let { "&volume=${it.encodeURLParameter()}" } ?: ""),
        ).checkedBody()

    suspend fun getReadingProgress(bookId: String): ReadingProgressDto? =
        authorizedGet("/api/books/$bookId/progress").checkedBody()

    suspend fun updateReadingProgress(
        bookId: String,
        request: UpdateReadingProgressRequestDto,
    ): ReadingProgressDto =
        httpClient.put(url("/api/books/$bookId/progress")) {
            accessToken()?.let(::bearerAuth)
            contentType(ContentType.Application.Json)
            setBody(request)
        }.checkedBody()

    suspend fun getReaderAppearanceSettings(): EpubReaderAppearanceSettings =
        authorizedGet("/api/settings/reader-appearance").checkedBody()

    suspend fun getReaderCacheSettings(): ReaderCacheSettings =
        authorizedGet("/api/settings/reader-cache").checkedBody()

    suspend fun getShelfReaderAppearanceSettings(
        shelfId: String,
    ): EpubReaderAppearanceSettings? =
        authorizedGet(
            "/api/settings/reader-appearance/shelves/${shelfId.encodeURLParameter()}",
        ).checkedBody()

    suspend fun updateReaderAppearanceSettings(
        settings: EpubReaderAppearanceSettings,
    ): EpubReaderAppearanceSettings =
        authorizedPut("/api/settings/reader-appearance", settings).checkedBody()

    suspend fun updateShelfReaderAppearanceSettings(
        shelfId: String,
        settings: EpubReaderAppearanceSettings,
    ): EpubReaderAppearanceSettings =
        authorizedPut(
            "/api/settings/reader-appearance/shelves/${shelfId.encodeURLParameter()}",
            settings,
        ).checkedBody()

    suspend fun deleteShelfReaderAppearanceSettings(shelfId: String) {
        authorizedDelete(
            "/api/settings/reader-appearance/shelves/${shelfId.encodeURLParameter()}",
        ).requireSuccess()
    }

    suspend fun getMangaReaderAppearanceSettings(): MangaReaderAppearanceSettings =
        authorizedGet("/api/settings/manga-reader-appearance").checkedBody()

    suspend fun getShelfMangaReaderAppearanceSettings(
        shelfId: String,
    ): MangaReaderAppearanceSettings? =
        authorizedGet(
            "/api/settings/manga-reader-appearance/shelves/${shelfId.encodeURLParameter()}",
        ).checkedBody()

    suspend fun updateMangaReaderAppearanceSettings(
        settings: MangaReaderAppearanceSettings,
    ): MangaReaderAppearanceSettings =
        authorizedPut("/api/settings/manga-reader-appearance", settings).checkedBody()

    suspend fun updateShelfMangaReaderAppearanceSettings(
        shelfId: String,
        settings: MangaReaderAppearanceSettings,
    ): MangaReaderAppearanceSettings =
        authorizedPut(
            "/api/settings/manga-reader-appearance/shelves/${shelfId.encodeURLParameter()}",
            settings,
        ).checkedBody()

    suspend fun deleteShelfMangaReaderAppearanceSettings(shelfId: String) {
        authorizedDelete(
            "/api/settings/manga-reader-appearance/shelves/${shelfId.encodeURLParameter()}",
        ).requireSuccess()
    }

    suspend fun getReaderSelectionMenuSettings(): ReaderSelectionMenuSettings =
        authorizedGet("/api/settings/reader-selection-menu").checkedBody()

    suspend fun updateReaderSelectionMenuSettings(
        settings: ReaderSelectionMenuSettings,
    ): ReaderSelectionMenuSettings =
        authorizedPut("/api/settings/reader-selection-menu", settings).checkedBody()

    suspend fun getTranslationSettingsStatus(): TranslationSettingsStatus =
        authorizedGet("/api/settings/translation").checkedBody()

    suspend fun translateReaderSelection(
        request: ReaderTranslationRequest,
        onEvent: suspend (ReaderTranslationEvent) -> Unit,
    ) {
        httpClient.sse(
            urlString = url("/api/reader/translate"),
            request = {
                method = HttpMethod.Post
                accessToken()?.let(::bearerAuth)
                contentType(ContentType.Application.Json)
                setBody(request)
            },
        ) {
            incoming.collect { event ->
                val data = event.data ?: return@collect
                when (event.event) {
                    "thinking" -> onEvent(
                        ReaderTranslationEvent.Thinking(
                            SseJson.decodeFromString<TranslationDeltaDto>(data).text,
                        ),
                    )
                    "delta" -> onEvent(
                        ReaderTranslationEvent.Text(
                            SseJson.decodeFromString<TranslationDeltaDto>(data).text,
                        ),
                    )
                    "done" -> onEvent(
                        ReaderTranslationEvent.Done(
                            SseJson.decodeFromString<TranslationDoneDto>(data).cacheHit,
                        ),
                    )
                    "error" -> onEvent(
                        ReaderTranslationEvent.Error(
                            SseJson.decodeFromString<TranslationErrorDto>(data).message,
                        ),
                    )
                }
            }
        }
    }

    suspend fun getBytes(pathOrUrl: String): ByteArray {
        return getBytes(pathOrUrl) { _, _ -> }
    }

    suspend fun getBytes(
        pathOrUrl: String,
        onProgress: suspend (receivedBytes: Long, totalBytes: Long?) -> Unit,
    ): ByteArray = loadMangaMedia(resolveUrl(pathOrUrl), baseUrl) { requestUrl ->
        val response = httpClient.get(requestUrl) {
            if (requestUrl == baseUrl || requestUrl.startsWith("$baseUrl/")) {
                accessToken()?.let(::bearerAuth)
            }
            onDownload(onProgress)
        }
        response.requireSuccess()
        response.bodyAsBytes()
    }

    fun oidcLoginUrl(): String {
        val returnTo = "/api/mobile/auth/oidc/complete"
        return url("/api/auth/oidc/login?returnTo=$returnTo")
    }

    fun resolveUrl(pathOrUrl: String): String =
        if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
            pathOrUrl
        } else {
            url(pathOrUrl)
        }

    private suspend fun authorizedGet(path: String) = httpClient.get(url(path)) {
        accessToken()?.let(::bearerAuth)
    }

    private suspend fun authorizedDelete(path: String) = httpClient.delete(url(path)) {
        accessToken()?.let(::bearerAuth)
    }

    private suspend inline fun <reified T> authorizedPut(path: String, body: T) =
        httpClient.put(url(path)) {
            accessToken()?.let(::bearerAuth)
            contentType(ContentType.Application.Json)
            setBody(body)
        }

    private fun url(path: String) = "$baseUrl${if (path.startsWith('/')) path else "/$path"}"
}

fun normalizeServerUrl(value: String): String {
    val trimmed = value.trim().trimEnd('/')
    return when {
        trimmed.startsWith("http://") || trimmed.startsWith("https://") -> trimmed
        else -> "http://$trimmed"
    }
}

private suspend inline fun <reified T> HttpResponse.checkedBody(): T {
    requireSuccess()
    return body()
}

private suspend fun HttpResponse.requireSuccess() {
    if (status.value in 200..299) return
    val message = runCatching { body<ErrorDto>().error }
        .getOrDefault("Server request failed.")
    throw KoyomiApiException(status.value, message)
}

@Serializable
private data class LoginRequest(val username: String, val password: String)

@Serializable
private data class OidcExchangeRequest(val code: String)

@Serializable
private data class MangaVolumeCompletionRequest(val scope: String)

@Serializable
private data class TranslationDeltaDto(val text: String)

@Serializable
private data class TranslationDoneDto(val cacheHit: Boolean = false)

@Serializable
private data class TranslationErrorDto(val message: String)

private val SseJson = Json {
    ignoreUnknownKeys = true
}

private fun MangaResolvedPageLayout.apiValue(): String = name.lowercase()

private fun MangaReadingDirection.apiValue(): String =
    when (this) {
        MangaReadingDirection.RightToLeft -> "rightToLeft"
        MangaReadingDirection.LeftToRight -> "leftToRight"
    }
