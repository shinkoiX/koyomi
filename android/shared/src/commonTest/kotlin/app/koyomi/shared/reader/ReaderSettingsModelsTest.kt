package app.koyomi.shared.reader

import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class ReaderSettingsModelsTest {
    @Test
    fun bookOverridesApplyOnlyTheirDeclaredKeys() {
        val shelfEpub = epubReaderAppearanceDefaults.copy(
            fontSize = 16f,
            lineHeight = 2f,
        )
        val epubOverride = EpubBookAppearanceOverride(
            settings = epubReaderAppearanceDefaults.copy(
                fontSize = 24f,
                lineHeight = 1.3f,
            ),
            keys = setOf(EpubAppearanceSettingKey.FontSize),
        )
        val shelfManga = mangaReaderAppearanceDefaults.copy(
            pageScale = 90,
            backgroundColor = MangaBackgroundColor.Gray,
        )
        val mangaOverride = MangaBookAppearanceOverride(
            settings = mangaReaderAppearanceDefaults.copy(
                pageScale = 130,
                backgroundColor = MangaBackgroundColor.White,
            ),
            keys = setOf(MangaAppearanceSettingKey.PageScale),
        )

        assertEquals(24f, epubOverride.applyTo(shelfEpub).fontSize)
        assertEquals(2f, epubOverride.applyTo(shelfEpub).lineHeight)
        assertEquals(130, mangaOverride.applyTo(shelfManga).pageScale)
        assertEquals(
            MangaBackgroundColor.Gray,
            mangaOverride.applyTo(shelfManga).backgroundColor,
        )
    }

    @Test
    fun serverSettingsUseTheWebContractEnumValues() {
        val json = Json
        val epub = epubReaderAppearanceDefaults.copy(
            readingDirection = EpubReadingDirection.Vertical,
            readingMode = EpubReadingMode.PageTurn,
        )
        val manga = mangaReaderAppearanceDefaults.copy(
            pageLayoutMode = MangaPageLayout.Double,
            pageTurnDirection = MangaReadingDirection.LeftToRight,
        )

        val epubJson = json.encodeToString(epub)
        val mangaJson = json.encodeToString(manga)

        assertTrue(epubJson.contains("\"readingDirection\":\"vertical\""))
        assertTrue(epubJson.contains("\"readingMode\":\"pageTurn\""))
        assertTrue(mangaJson.contains("\"pageLayoutMode\":\"double\""))
        assertTrue(mangaJson.contains("\"pageTurnDirection\":\"leftToRight\""))
        assertEquals(epub, json.decodeFromString<EpubReaderAppearanceSettings>(epubJson))
        assertEquals(manga, json.decodeFromString<MangaReaderAppearanceSettings>(mangaJson))
    }
}
