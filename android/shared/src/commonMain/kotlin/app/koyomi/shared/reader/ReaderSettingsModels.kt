package app.koyomi.shared.reader

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class ReaderFontFamily {
    @SerialName("serif")
    Serif,

    @SerialName("sans")
    Sans,

    @SerialName("mono")
    Mono,
}

@Serializable
enum class ReaderTextColor {
    @SerialName("primary")
    Primary,

    @SerialName("secondary")
    Secondary,

    @SerialName("tertiary")
    Tertiary,

    @SerialName("white")
    White,
}

@Serializable
enum class ReaderBackgroundColor {
    @SerialName("light")
    Light,

    @SerialName("warm")
    Warm,

    @SerialName("dark")
    Dark,
}

@Serializable
enum class MangaBackgroundColor {
    @SerialName("white")
    White,

    @SerialName("gray")
    Gray,

    @SerialName("black")
    Black,
}

@Serializable
data class ReaderHorizontalScrollMargins(
    val left: Float,
    val right: Float,
    val locked: Boolean,
)

@Serializable
data class ReaderVerticalScrollMargins(
    val bottom: Float,
    val locked: Boolean,
    val top: Float,
)

@Serializable
data class ReaderPageTurnMargins(
    val bottom: Float,
    val horizontalLocked: Boolean,
    val left: Float,
    val right: Float,
    val top: Float,
    val verticalLocked: Boolean,
)

@Serializable
data class EpubReaderAppearanceSettings(
    val backgroundColor: ReaderBackgroundColor,
    val contentWidth: Float,
    val fontFamily: ReaderFontFamily,
    val fontSize: Float,
    val doubleClickFullscreenMode: Boolean,
    val horizontalPageTurnMargins: ReaderPageTurnMargins,
    val horizontalScrollMargins: ReaderHorizontalScrollMargins,
    val letterSpacing: Float,
    val lineHeight: Float,
    val paragraphSpacing: Float,
    val readingDirection: EpubReadingDirection,
    val readingMode: EpubReadingMode,
    val textColor: ReaderTextColor,
    val verticalPageTurnMargins: ReaderPageTurnMargins,
    val verticalScrollMargins: ReaderVerticalScrollMargins,
)

@Serializable
data class MangaReaderAppearanceSettings(
    val backgroundColor: MangaBackgroundColor,
    val doubleClickFullscreenMode: Boolean,
    val doublePageIncludesCover: Boolean,
    val pageLayoutMode: MangaPageLayout,
    val pageScale: Int,
    val pageTurnDirection: MangaReadingDirection,
    val readingMode: MangaReadingMode,
)

@Serializable
enum class EpubAppearanceSettingKey {
    BackgroundColor,
    ContentWidth,
    DoubleClickFullscreenMode,
    FontFamily,
    FontSize,
    HorizontalPageTurnMargins,
    HorizontalScrollMargins,
    LetterSpacing,
    LineHeight,
    ParagraphSpacing,
    ReadingDirection,
    ReadingMode,
    TextColor,
    VerticalPageTurnMargins,
    VerticalScrollMargins,
}

@Serializable
data class EpubBookAppearanceOverride(
    val settings: EpubReaderAppearanceSettings,
    val keys: Set<EpubAppearanceSettingKey>,
)

@Serializable
enum class MangaAppearanceSettingKey {
    BackgroundColor,
    DoubleClickFullscreenMode,
    DoublePageIncludesCover,
    PageLayoutMode,
    PageScale,
    PageTurnDirection,
    ReadingMode,
}

@Serializable
data class MangaBookAppearanceOverride(
    val settings: MangaReaderAppearanceSettings,
    val keys: Set<MangaAppearanceSettingKey>,
)

@Serializable
data class ReaderBookAppearanceOverrides(
    val epubByBookKey: Map<String, EpubBookAppearanceOverride> = emptyMap(),
    val mangaByBookKey: Map<String, MangaBookAppearanceOverride> = emptyMap(),
)

enum class ReaderSettingsScope {
    Book,
    Shelf,
    Global,
}

@Serializable
enum class ReaderSelectionActionId {
    @SerialName("copy")
    Copy,

    @SerialName("search")
    Search,

    @SerialName("chatgpt")
    ChatGpt,

    @SerialName("share")
    Share,

    @SerialName("translate")
    Translate,
}

@Serializable
data class ReaderSelectionActionSettings(
    val enabled: Boolean,
    val id: ReaderSelectionActionId,
)

@Serializable
data class ReaderSelectionMenuSettings(
    val actions: List<ReaderSelectionActionSettings>,
    val chatGptPrompt: String,
)

@Serializable
data class TranslationSettingsStatus(
    val apiKeyConfigured: Boolean,
    val apiKeyMasked: String,
    val baseUrl: String,
    val defaultModel: String,
    val deeplxApiKeyConfigured: Boolean,
    val deeplxApiKeyMasked: String,
    val deeplxBaseUrl: String,
    val geminiApiKeyConfigured: Boolean = false,
    val geminiApiKeyMasked: String = "",
    val geminiBaseUrl: String = "",
    val geminiDefaultModel: String = "",
    val geminiModels: List<String> = emptyList(),
    val models: List<String>,
    val openAiApiKeyConfigured: Boolean,
    val openAiApiKeyMasked: String,
    val openAiBaseUrl: String,
    val openAiDefaultModel: String = "",
    val openAiModels: List<String> = emptyList(),
    val provider: String,
    val targetLang: String,
) {
    val isAvailable: Boolean
        get() = provider != "none"

    val isLlmProvider: Boolean
        get() = provider == "openai" || provider == "gemini"

    val isConfigured: Boolean
        get() = isAvailable &&
            apiKeyConfigured &&
            baseUrl.isNotBlank() &&
            when {
                isLlmProvider -> models.isNotEmpty()
                provider == "deeplx" -> targetLang.isNotBlank()
                else -> false
            }
}

@Serializable
data class MangaTranslationTarget(
    val doublePageIncludesCover: Boolean,
    val pageIndex: Int,
    val pageLayout: MangaResolvedPageLayout,
    val pageTurnDirection: MangaReadingDirection,
    val volumeId: String,
)

@Serializable
data class ReaderTranslationRequest(
    val bookId: String? = null,
    val mangaImage: MangaTranslationTarget? = null,
    val model: String? = null,
    val prompt: String? = null,
    val selectedText: String,
)

sealed interface ReaderTranslationEvent {
    data class Thinking(val value: String) : ReaderTranslationEvent
    data class Text(val value: String) : ReaderTranslationEvent
    data class Done(val cacheHit: Boolean) : ReaderTranslationEvent
    data class Error(val message: String) : ReaderTranslationEvent
}

val epubReaderAppearanceDefaults = EpubReaderAppearanceSettings(
    backgroundColor = ReaderBackgroundColor.Light,
    contentWidth = 42f,
    fontFamily = ReaderFontFamily.Serif,
    fontSize = 18f,
    doubleClickFullscreenMode = true,
    horizontalPageTurnMargins = ReaderPageTurnMargins(
        bottom = 4f,
        horizontalLocked = true,
        left = 1.5f,
        right = 1.5f,
        top = 4f,
        verticalLocked = true,
    ),
    horizontalScrollMargins = ReaderHorizontalScrollMargins(
        left = 1.5f,
        locked = true,
        right = 1.5f,
    ),
    letterSpacing = 0f,
    lineHeight = 1.75f,
    paragraphSpacing = 0f,
    readingDirection = EpubReadingDirection.Horizontal,
    readingMode = EpubReadingMode.Scroll,
    textColor = ReaderTextColor.Primary,
    verticalPageTurnMargins = ReaderPageTurnMargins(
        bottom = 4f,
        horizontalLocked = true,
        left = 1.5f,
        right = 1.5f,
        top = 4f,
        verticalLocked = true,
    ),
    verticalScrollMargins = ReaderVerticalScrollMargins(
        bottom = 4f,
        locked = true,
        top = 4f,
    ),
)

val mangaReaderAppearanceDefaults = MangaReaderAppearanceSettings(
    backgroundColor = MangaBackgroundColor.Black,
    doubleClickFullscreenMode = true,
    doublePageIncludesCover = false,
    pageLayoutMode = MangaPageLayout.Adaptive,
    pageScale = 100,
    pageTurnDirection = MangaReadingDirection.RightToLeft,
    readingMode = MangaReadingMode.PageTurn,
)

val readerSelectionMenuDefaults = ReaderSelectionMenuSettings(
    actions = ReaderSelectionActionId.entries.map {
        ReaderSelectionActionSettings(enabled = true, id = it)
    },
    chatGptPrompt = "Translate to ZH",
)

fun EpubBookAppearanceOverride.applyTo(
    base: EpubReaderAppearanceSettings,
): EpubReaderAppearanceSettings =
    keys.fold(base) { settings, key ->
        when (key) {
            EpubAppearanceSettingKey.BackgroundColor ->
                settings.copy(backgroundColor = this.settings.backgroundColor)
            EpubAppearanceSettingKey.ContentWidth ->
                settings.copy(contentWidth = this.settings.contentWidth)
            EpubAppearanceSettingKey.DoubleClickFullscreenMode ->
                settings.copy(
                    doubleClickFullscreenMode = this.settings.doubleClickFullscreenMode,
                )
            EpubAppearanceSettingKey.FontFamily ->
                settings.copy(fontFamily = this.settings.fontFamily)
            EpubAppearanceSettingKey.FontSize ->
                settings.copy(fontSize = this.settings.fontSize)
            EpubAppearanceSettingKey.HorizontalPageTurnMargins ->
                settings.copy(horizontalPageTurnMargins = this.settings.horizontalPageTurnMargins)
            EpubAppearanceSettingKey.HorizontalScrollMargins ->
                settings.copy(horizontalScrollMargins = this.settings.horizontalScrollMargins)
            EpubAppearanceSettingKey.LetterSpacing ->
                settings.copy(letterSpacing = this.settings.letterSpacing)
            EpubAppearanceSettingKey.LineHeight ->
                settings.copy(lineHeight = this.settings.lineHeight)
            EpubAppearanceSettingKey.ParagraphSpacing ->
                settings.copy(paragraphSpacing = this.settings.paragraphSpacing)
            EpubAppearanceSettingKey.ReadingDirection ->
                settings.copy(readingDirection = this.settings.readingDirection)
            EpubAppearanceSettingKey.ReadingMode ->
                settings.copy(readingMode = this.settings.readingMode)
            EpubAppearanceSettingKey.TextColor ->
                settings.copy(textColor = this.settings.textColor)
            EpubAppearanceSettingKey.VerticalPageTurnMargins ->
                settings.copy(verticalPageTurnMargins = this.settings.verticalPageTurnMargins)
            EpubAppearanceSettingKey.VerticalScrollMargins ->
                settings.copy(verticalScrollMargins = this.settings.verticalScrollMargins)
        }
    }

fun MangaBookAppearanceOverride.applyTo(
    base: MangaReaderAppearanceSettings,
): MangaReaderAppearanceSettings =
    keys.fold(base) { settings, key ->
        when (key) {
            MangaAppearanceSettingKey.BackgroundColor ->
                settings.copy(backgroundColor = this.settings.backgroundColor)
            MangaAppearanceSettingKey.DoubleClickFullscreenMode ->
                settings.copy(
                    doubleClickFullscreenMode = this.settings.doubleClickFullscreenMode,
                )
            MangaAppearanceSettingKey.DoublePageIncludesCover ->
                settings.copy(doublePageIncludesCover = this.settings.doublePageIncludesCover)
            MangaAppearanceSettingKey.PageLayoutMode ->
                settings.copy(pageLayoutMode = this.settings.pageLayoutMode)
            MangaAppearanceSettingKey.PageScale ->
                settings.copy(pageScale = this.settings.pageScale)
            MangaAppearanceSettingKey.PageTurnDirection ->
                settings.copy(pageTurnDirection = this.settings.pageTurnDirection)
            MangaAppearanceSettingKey.ReadingMode ->
                settings.copy(readingMode = this.settings.readingMode)
        }
    }
