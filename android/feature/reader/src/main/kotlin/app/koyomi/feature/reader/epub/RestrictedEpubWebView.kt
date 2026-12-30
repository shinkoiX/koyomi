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
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.shared.reader.EpubNavigationTarget
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.EpubReaderAppearanceSettings
import app.koyomi.shared.reader.ReaderBackgroundColor
import app.koyomi.shared.reader.ReaderFontFamily
import app.koyomi.shared.reader.ReaderPosition
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import kotlinx.coroutines.runBlocking

private const val TrustedOrigin = "https://appassets.androidplatform.net"
private const val ReaderUrl = "$TrustedOrigin/assets/reader/reader.html"

data class EpubRendererConfig(
    val appearance: EpubReaderAppearanceSettings,
    val publication: EpubPublication?,
    val restorePosition: ReaderPosition?,
    val restoreToken: String?,
    val preloadedPublications: List<EpubPreloadedPublication>,
    val scrollNavigationLabels: EpubScrollNavigationLabels,
    val previousBookLabel: String? = null,
    val nextBookLabel: String? = null,
)

data class EpubScrollNavigationLabels(
    val firstChapter: String,
    val lastChapter: String,
    val pullNext: String,
    val pullPrevious: String,
    val releaseNext: String,
    val releasePrevious: String,
)

@Composable
internal fun RestrictedEpubWebView(
    config: EpubRendererConfig,
    command: EpubReaderCommand?,
    onEvent: (EpubBridgeEvent) -> Unit,
    loadResource: suspend (String) -> ByteArray,
    modifier: Modifier = Modifier,
) {
    var rendererGeneration by remember { mutableIntStateOf(0) }

    key(rendererGeneration) {
        RestrictedEpubWebViewInstance(
            config = config,
            command = command,
            onEvent = { event ->
                onEvent(event)
                if (event == EpubBridgeEvent.RendererGone) {
                    rendererGeneration += 1
                }
            },
            loadResource = loadResource,
            modifier = modifier,
        )
    }
}

@Composable
private fun RestrictedEpubWebViewInstance(
    config: EpubRendererConfig,
    command: EpubReaderCommand?,
    onEvent: (EpubBridgeEvent) -> Unit,
    loadResource: suspend (String) -> ByteArray,
    modifier: Modifier,
) {
    var rendererReady by remember { mutableStateOf(false) }
    var appliedPublicationKey by remember { mutableStateOf<String?>(null) }
    var appliedLayoutKey by remember { mutableStateOf<String?>(null) }
    var appliedRestoreToken by remember { mutableStateOf<String?>(null) }
    var appliedPreviousBook by remember { mutableStateOf<String?>(null) }
    var appliedNextBook by remember { mutableStateOf<String?>(null) }
    var appliedPreloadKey by remember { mutableStateOf<String?>(null) }
    var appliedWhileReady by remember { mutableStateOf(false) }
    var appliedCommandSequence by remember {
        mutableIntStateOf(command?.sequence ?: 0)
    }
    val currentOnEvent by rememberUpdatedState(onEvent)
    val currentLoadResource by rememberUpdatedState(loadResource)

    AndroidView(
        factory = { context ->
            createRestrictedWebView(
                context = context,
                onEvent = { event ->
                    if (event is EpubBridgeEvent.Ready) {
                        rendererReady = true
                    }
                    currentOnEvent(event)
                },
                loadResource = { path -> currentLoadResource(path) },
            )
        },
        modifier = modifier,
        update = { webView ->
            if (!rendererReady) {
                appliedWhileReady = false
            }
            val publicationKey = config.publication?.rendererKey()
            val layoutKey = listOf(
                config.appearance,
                config.scrollNavigationLabels,
                config.restoreToken,
            ).joinToString("|")
            val preloadKey = config.preloadedPublications.joinToString(
                separator = "|",
                transform = EpubPreloadedPublication::rendererKey,
            )
            if (rendererReady && (!appliedWhileReady || appliedPublicationKey != publicationKey)) {
                appliedPublicationKey = publicationKey
                appliedPreviousBook = null
                appliedNextBook = null
                appliedLayoutKey = layoutKey
                appliedRestoreToken = config.restoreToken
                appliedPreloadKey = preloadKey
                appliedWhileReady = true
                webView.evaluateJavascript(config.toPublicationJavaScript(), null)
            } else if (rendererReady && appliedLayoutKey != layoutKey) {
                val forceRestore = shouldForceRendererRestore(
                    previousToken = appliedRestoreToken,
                    nextToken = config.restoreToken,
                )
                appliedLayoutKey = layoutKey
                appliedRestoreToken = config.restoreToken
                appliedPreloadKey = preloadKey
                webView.evaluateJavascript(config.toLayoutJavaScript(forceRestore), null)
            } else if (rendererReady && appliedPreloadKey != preloadKey) {
                appliedPreloadKey = preloadKey
                webView.evaluateJavascript(config.toPreloadJavaScript(), null)
            }
            if (rendererReady && appliedPreviousBook != config.previousBookLabel) {
                appliedPreviousBook = config.previousBookLabel
                val label = JSONObject.quote(config.previousBookLabel.orEmpty())
                webView.evaluateJavascript("window.koyomiReader?.setPreviousBook($label)", null)
            }
            if (rendererReady && appliedNextBook != config.nextBookLabel) {
                appliedNextBook = config.nextBookLabel
                val label = JSONObject.quote(config.nextBookLabel.orEmpty())
                webView.evaluateJavascript("window.koyomiReader?.setNextBook($label)", null)
            }
            if (rendererReady &&
                command != null &&
                command.sequence > appliedCommandSequence
            ) {
                appliedCommandSequence = command.sequence
                webView.evaluateJavascript(command.toJavaScript(), null)
            }
        },
        onRelease = WebView::destroy,
    )
}

internal fun shouldForceRendererRestore(
    previousToken: String?,
    nextToken: String?,
): Boolean = previousToken != nextToken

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
    webView.isLongClickable = false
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
        val chapterIndex = it.chapters.indexOfFirst { chapter ->
            chapter.id == it.selectedChapterId
        }
        "window.koyomiReader?.setPublication(" +
            "${JSONObject.quote(it.rendererKey())}," +
            "${JSONObject.quote(it.selectedChapterId)}," +
            "${JSONObject.quote(it.chapterTitle)}," +
            "$paragraphs," +
            "${restorePosition.toJavaScript()}," +
            "${it.navigationTarget.toJavaScript()}," +
            "${chapterIndex > 0}," +
            "${chapterIndex < it.chapters.lastIndex}," +
            "${it.bookStylesheet?.let(JSONObject::quote) ?: "null"});"
    }.orEmpty()
    return toApplyConfigJavaScript(forceRestore = false) +
        publicationScript +
        toPreloadJavaScript()
}

internal fun EpubRendererConfig.toLayoutJavaScript(forceRestore: Boolean): String =
    toApplyConfigJavaScript(forceRestore) + toPreloadJavaScript()

private fun EpubRendererConfig.toApplyConfigJavaScript(forceRestore: Boolean): String {
    val directionValue = if (appearance.readingDirection == EpubReadingDirection.Horizontal) {
        "horizontal"
    } else {
        "vertical"
    }
    val modeValue = if (appearance.readingMode == EpubReadingMode.Scroll) {
        "scroll"
    } else {
        "pageTurn"
    }
    return "window.koyomiReader?.applyConfig(" +
        "'$directionValue','$modeValue',${appearance.toJavaScript()}," +
        "${restorePosition.toJavaScript()}," +
        "$forceRestore," +
        "${scrollNavigationLabels.toJavaScript()});"
}

// A refreshed stylesheet can change layout without changing the underlying EPUB revision.
private fun EpubPublication.rendererKey() =
    "$bookId:$contentRevision:$selectedChapterId:${stylesheetKey(bookStylesheet)}"

private fun EpubPreloadedPublication.rendererKey() =
    "$bookId:$contentRevision:$selectedChapterId:${stylesheetKey(bookStylesheet)}"

private fun stylesheetKey(bookStylesheet: String?) = bookStylesheet?.hashCode()?.toString() ?: "plain"

private fun EpubRendererConfig.toPreloadJavaScript(): String {
    val publications = JSONArray().apply {
        preloadedPublications.forEach { publication ->
            put(
                JSONObject()
                    .put("key", publication.rendererKey())
                    .put("selectedChapterId", publication.selectedChapterId)
                    .put("title", publication.chapterTitle)
                    .put("paragraphs", JSONArray(publication.paragraphs)),
            )
        }
    }
    return "window.koyomiReader?.preloadPublications($publications);"
}

private fun ReaderPosition?.toJavaScript(): String = this?.let {
    JSONObject()
        .put("paragraphIndex", anchorIndex)
        .put("paragraphOffsetPx", anchorOffsetPx.toDouble())
        .put("chapterProgress", contentProgress.toDouble())
        .put("atBookEnd", bookProgress == 1f)
        .toString()
} ?: "null"

private fun EpubNavigationTarget?.toJavaScript(): String = when (this) {
    null -> "null"
    EpubNavigationTarget.Start -> JSONObject().put("type", "start").toString()
    EpubNavigationTarget.End -> JSONObject().put("type", "end").toString()
    is EpubNavigationTarget.Fragment -> JSONObject()
        .put("type", "fragment")
        .put("id", id)
        .toString()
}

private fun EpubScrollNavigationLabels.toJavaScript(): String = JSONObject()
    .put("firstChapter", firstChapter)
    .put("lastChapter", lastChapter)
    .put("pullNext", pullNext)
    .put("pullPrevious", pullPrevious)
    .put("releaseNext", releaseNext)
    .put("releasePrevious", releasePrevious)
    .toString()

private fun EpubReaderCommand.toJavaScript(): String = when (type) {
    EpubReaderCommandType.Previous -> "window.koyomiReader?.goRelative(-1)"
    EpubReaderCommandType.Next -> "window.koyomiReader?.goRelative(1)"
    EpubReaderCommandType.GoToPage ->
        "window.koyomiReader?.goToPage(${checkNotNull(pageIndex)})"
    EpubReaderCommandType.ClearSelection -> "window.koyomiReader?.clearSelection()"
}

private fun EpubReaderAppearanceSettings.toJavaScript(): String {
    val margins = when {
        readingDirection == EpubReadingDirection.Horizontal &&
            readingMode == EpubReadingMode.Scroll -> ReaderPhysicalMargins(
            top = 4f,
            right = horizontalScrollMargins.right,
            bottom = 4f,
            left = horizontalScrollMargins.left,
        )
        readingDirection == EpubReadingDirection.Vertical &&
            readingMode == EpubReadingMode.Scroll -> ReaderPhysicalMargins(
            top = verticalScrollMargins.top,
            right = 1.5f,
            bottom = verticalScrollMargins.bottom,
            left = 1.5f,
        )
        readingDirection == EpubReadingDirection.Horizontal -> horizontalPageTurnMargins
            .let { ReaderPhysicalMargins(it.top, it.right, it.bottom, it.left) }
        else -> verticalPageTurnMargins
            .let { ReaderPhysicalMargins(it.top, it.right, it.bottom, it.left) }
    }
    return JSONObject()
        .put("backgroundColor", backgroundColor.cssColor())
        .put("textColor", backgroundColor.textPalette().color(textColor).toCss())
        .put("linkColor", (if (backgroundColor == ReaderBackgroundColor.Dark) KoyomiColors.AccentVivid else KoyomiColors.AccentStrong).toCss())
        .put("fontFamily", fontFamily.cssValue())
        .put("fontSize", fontSize)
        .put("letterSpacing", letterSpacing)
        .put("lineHeight", lineHeight)
        .put("paragraphSpacing", paragraphSpacing)
        .put("contentWidth", contentWidth)
        .put("pageInline", 1.5)
        .put("pageBlock", 4)
        .put("marginTop", margins.top)
        .put("marginRight", margins.right)
        .put("marginBottom", margins.bottom)
        .put("marginLeft", margins.left)
        .toString()
}

private data class ReaderPhysicalMargins(
    val top: Float,
    val right: Float,
    val bottom: Float,
    val left: Float,
)

private fun ReaderBackgroundColor.cssColor(): String = when (this) {
    ReaderBackgroundColor.Light -> KoyomiColors.SurfaceReader
    ReaderBackgroundColor.Warm -> KoyomiColors.SurfaceReaderWarm
    ReaderBackgroundColor.Dark -> KoyomiColors.SurfaceReaderDark
}.toCss()

private fun androidx.compose.ui.graphics.Color.toCss() =
    "#" + (toArgb() and 0xffffff).toString(16).padStart(6, '0')

private fun ReaderFontFamily.cssValue(): String = when (this) {
    ReaderFontFamily.Serif ->
        "ui-serif, Georgia, Cambria, \"Times New Roman\", Times, serif"
    ReaderFontFamily.Sans -> "ui-sans-serif, system-ui, sans-serif"
    ReaderFontFamily.Mono ->
        "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
}
