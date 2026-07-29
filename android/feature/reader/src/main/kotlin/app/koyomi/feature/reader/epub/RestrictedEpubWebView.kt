package app.koyomi.feature.reader.epub

import android.annotation.SuppressLint
import android.content.pm.ApplicationInfo
import android.graphics.Color
import android.net.Uri
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.view.ViewGroup
import android.webkit.MimeTypeMap
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.ReaderPosition
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import kotlinx.coroutines.runBlocking

private const val TrustedOrigin = "https://appassets.androidplatform.net"
private const val ReaderUrl = "$TrustedOrigin/assets/reader/reader.html"

data class EpubRendererConfig(
    val direction: EpubReadingDirection,
    val mode: EpubReadingMode,
    val publication: EpubPublication?,
    val restorePosition: ReaderPosition?,
)

@Composable
internal fun RestrictedEpubWebView(
    config: EpubRendererConfig,
    rendererReady: Boolean,
    command: EpubReaderCommand?,
    onEvent: (EpubBridgeEvent) -> Unit,
    loadResource: suspend (String) -> ByteArray,
    modifier: Modifier = Modifier,
) {
    var appliedPublicationKey by remember { mutableStateOf<String?>(null) }
    var appliedLayoutKey by remember { mutableStateOf<String?>(null) }
    var appliedWhileReady by remember { mutableStateOf(false) }
    var appliedCommandSequence by remember { mutableStateOf(0) }

    AndroidView(
        factory = { context ->
            createRestrictedWebView(
                context = context,
                onEvent = onEvent,
                loadResource = loadResource,
            )
        },
        modifier = modifier,
        update = { webView ->
            if (!rendererReady) {
                appliedWhileReady = false
            }
            val publicationKey = config.publication?.rendererKey()
            val layoutKey = "${config.direction}:${config.mode}"
            if (rendererReady && (!appliedWhileReady || appliedPublicationKey != publicationKey)) {
                appliedPublicationKey = publicationKey
                appliedLayoutKey = layoutKey
                appliedWhileReady = true
                webView.evaluateJavascript(config.toPublicationJavaScript(), null)
            } else if (rendererReady && appliedLayoutKey != layoutKey) {
                appliedLayoutKey = layoutKey
                webView.evaluateJavascript(config.toLayoutJavaScript(), null)
            }
            if (command != null && command.sequence > appliedCommandSequence) {
                appliedCommandSequence = command.sequence
                webView.evaluateJavascript(command.toJavaScript(), null)
            }
        },
        onRelease = WebView::destroy,
    )
}

@SuppressLint("SetJavaScriptEnabled")
private fun createRestrictedWebView(
    context: android.content.Context,
    onEvent: (EpubBridgeEvent) -> Unit,
    loadResource: suspend (String) -> ByteArray,
): WebView {
    val assetLoader = WebViewAssetLoader.Builder()
        .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
        .build()
    val webView = WebView(context)
    webView.layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
    )

    if (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
        WebView.setWebContentsDebuggingEnabled(true)
    }

    with(webView.settings) {
        javaScriptEnabled = true
        allowFileAccess = false
        allowContentAccess = false
        allowFileAccessFromFileURLs = false
        allowUniversalAccessFromFileURLs = false
        blockNetworkLoads = true
        cacheMode = WebSettings.LOAD_NO_CACHE
        databaseEnabled = false
        domStorageEnabled = false
        javaScriptCanOpenWindowsAutomatically = false
        mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        setSupportMultipleWindows(false)
    }

    webView.setBackgroundColor(Color.TRANSPARENT)
    webView.isLongClickable = true
    webView.webViewClient = object : WebViewClient() {
        override fun shouldInterceptRequest(
            view: WebView,
            request: WebResourceRequest,
        ): WebResourceResponse? =
            request.toReaderResourceResponse(loadResource)
                ?: assetLoader.shouldInterceptRequest(request.url)

        override fun shouldOverrideUrlLoading(
            view: WebView,
            request: WebResourceRequest,
        ): Boolean = !request.url.isTrustedReaderUri()

        override fun onRenderProcessGone(
            view: WebView,
            detail: RenderProcessGoneDetail,
        ): Boolean {
            onEvent(EpubBridgeEvent.RendererGone)
            view.destroy()
            return true
        }
    }

    check(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
    WebViewCompat.addWebMessageListener(
        webView,
        "KoyomiBridge",
        setOf(TrustedOrigin),
        object : WebViewCompat.WebMessageListener {
            override fun onPostMessage(
                view: WebView,
                message: WebMessageCompat,
                sourceOrigin: Uri,
                isMainFrame: Boolean,
                replyProxy: JavaScriptReplyProxy,
            ) {
                if (!isMainFrame || !sourceOrigin.isTrustedReaderUri()) {
                    return
                }
                message.data
                    ?.let(::parseEpubBridgeMessage)
                    ?.let(onEvent)
            }
        },
    )

    webView.loadUrl(ReaderUrl)
    return webView
}

private fun WebResourceRequest.toReaderResourceResponse(
    loadResource: suspend (String) -> ByteArray,
): WebResourceResponse? {
    val requestUri = url
    if (!requestUri.isTrustedReaderUri() ||
        !requestUri.encodedPath.orEmpty().matches(ReaderResourcePath)
    ) {
        return null
    }
    val path = requestUri.encodedPath.orEmpty() +
        requestUri.encodedQuery?.let { "?$it" }.orEmpty()
    val bytes = runCatching {
        runBlocking { loadResource(path) }
    }.getOrElse {
        return WebResourceResponse(
            "text/plain",
            Charsets.UTF_8.name(),
            502,
            "Reader resource unavailable",
            emptyMap(),
            ByteArrayInputStream(ByteArray(0)),
        )
    }
    val extension = MimeTypeMap.getFileExtensionFromUrl(
        requestUri.getQueryParameter("path").orEmpty(),
    )
    val mimeType = MimeTypeMap.getSingleton()
        .getMimeTypeFromExtension(extension)
        ?: "application/octet-stream"
    return WebResourceResponse(
        mimeType,
        null,
        ByteArrayInputStream(bytes),
    )
}

private fun Uri.isTrustedReaderUri(): Boolean =
    scheme == "https" && host == "appassets.androidplatform.net"

private val ReaderResourcePath = Regex("^/api/books/[^/]+/resource$")

private fun EpubRendererConfig.toPublicationJavaScript(): String {
    val publicationScript = publication?.let {
        val paragraphs = JSONArray(it.paragraphs).toString()
        "window.koyomiReader?.setPublication(" +
            "${JSONObject.quote(it.rendererKey())}," +
            "${JSONObject.quote(it.selectedChapterId)}," +
            "${JSONObject.quote(it.chapterTitle)}," +
            "$paragraphs," +
            "${restorePosition.toJavaScript()}," +
            "${it.targetFragment.toJavaScriptString()});"
    }.orEmpty()
    return publicationScript + toLayoutJavaScript()
}

private fun EpubRendererConfig.toLayoutJavaScript(): String {
    val directionValue = if (direction == EpubReadingDirection.Horizontal) {
        "horizontal"
    } else {
        "vertical"
    }
    val modeValue = if (mode == EpubReadingMode.Scroll) "scroll" else "pageTurn"
    return "window.koyomiReader?.applyConfig(" +
        "'$directionValue','$modeValue',${restorePosition.toJavaScript()})"
}

private fun EpubPublication.rendererKey() = "$bookId:$contentRevision:$selectedChapterId"

private fun ReaderPosition?.toJavaScript(): String = this?.let {
    JSONObject()
        .put("paragraphIndex", anchorIndex)
        .put("paragraphOffsetPx", anchorOffsetPx.toDouble())
        .put("chapterProgress", contentProgress.toDouble())
        .toString()
} ?: "null"

private fun String?.toJavaScriptString(): String =
    this?.let(JSONObject::quote) ?: "null"

private fun EpubReaderCommand.toJavaScript(): String = when (type) {
    EpubReaderCommandType.Previous -> "window.koyomiReader?.goRelative(-1)"
    EpubReaderCommandType.Next -> "window.koyomiReader?.goRelative(1)"
}
