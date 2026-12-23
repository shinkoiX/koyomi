package app.koyomi.shared.network

import io.ktor.http.Url
import kotlin.time.Clock

private val mangaPagePath = Regex(
    """/api/books/[^/]+/manga/volumes/[^/]+/(source-pages/\d+|pages/\d+\.webp)""",
)

// A disk snapshot can outlive its signed page URLs. Only the configured API
// receives the session token and can issue a new media redirect.
internal suspend fun loadMangaMedia(
    resolvedUrl: String,
    baseUrl: String,
    nowSeconds: Long = Clock.System.now().epochSeconds,
    fetch: suspend (String) -> ByteArray,
): ByteArray {
    val media = Url(resolvedUrl)
    val expires = media.parameters["_exp"]?.toLongOrNull()
    if (expires == null || media.parameters["_sig"] == null || !mangaPagePath.matches(media.encodedPath)) {
        return fetch(resolvedUrl)
    }

    if (expires > nowSeconds) {
        try {
            return fetch(resolvedUrl)
        } catch (error: KoyomiApiException) {
            if (error.statusCode != 401) throw error
        }
    }

    val query = media.encodedQuery.split('&')
        .filterNot { it.startsWith("_sig=") || it.startsWith("_exp=") }
        .joinToString("&")
    val path = media.encodedPath + if (query.isEmpty()) "" else "?$query"
    return fetch(baseUrl + path)
}
