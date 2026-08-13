package app.koyomi.android

import java.net.URI
import java.net.URISyntaxException
import java.net.URLDecoder

internal sealed interface OidcCallback {
    data class ExchangeCode(val value: String) : OidcCallback
    data object Failed : OidcCallback
}

internal fun parseOidcCallback(uri: String): OidcCallback {
    val parsedUri = try {
        URI(uri)
    } catch (_: URISyntaxException) {
        return OidcCallback.Failed
    }
    if (parsedUri.scheme != "koyomi" || parsedUri.host != "auth") {
        return OidcCallback.Failed
    }

    val code = parsedUri.rawQuery
        ?.split('&')
        ?.mapNotNull { part ->
            val key = part.substringBefore('=')
            val value = part.substringAfter('=', missingDelimiterValue = "")
            if (key == "code") URLDecoder.decode(value, Charsets.UTF_8.name()) else null
        }
        ?.firstOrNull()
        .orEmpty()

    return if (code.isBlank()) OidcCallback.Failed else OidcCallback.ExchangeCode(code)
}
