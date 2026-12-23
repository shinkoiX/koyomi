package app.koyomi.shared.network

import kotlinx.coroutines.runBlocking
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class MangaMediaRequestTest {
    private val api = "https://api.example.test"
    private val media = "https://media.example.test"
    private val volume = "/api/books/book/manga/volumes/volume"

    @Test
    fun expiredRawPageUsesTheAuthenticatedApiAndKeepsTheFingerprint() = runBlocking {
        val path = "$volume/source-pages/4?v=abc"
        val requests = mutableListOf<String>()
        loadMangaMedia("$media$path&_exp=30&_sig=old", api, 30) {
            requests.add(it)
            byteArrayOf()
        }
        assertEquals(listOf("$api$path"), requests)
    }

    @Test
    fun rejectedSignedPageRetriesOnceWithLayoutQueryIntact() = runBlocking {
        val path = "$volume/pages/3.webp?pageLayout=double&pageTurnDirection=leftToRight"
        val signed = "$media$path&_sig=test&_exp=50"
        val requests = mutableListOf<String>()
        assertFailsWith<KoyomiApiException> {
            loadMangaMedia(signed, api, 30) {
                requests.add(it)
                throw KoyomiApiException(401, "Unauthorized")
            }
        }
        assertEquals(listOf(signed, "$api$path"), requests)
    }

    @Test
    fun nonMediaAndValidSignedRequestsKeepTheirOriginalUrl() = runBlocking {
        val requests = mutableListOf<String>()
        val urls = listOf(
            "$media$volume/source-pages/1?_exp=31&_sig=valid",
            "$media/other?_exp=1&_sig=old",
            "$api$volume/source-pages/1?v=abc",
        )
        urls.forEach { url ->
            loadMangaMedia(url, api, 30) {
                requests.add(it)
                byteArrayOf()
            }
        }
        assertEquals(urls, requests)
    }
}
