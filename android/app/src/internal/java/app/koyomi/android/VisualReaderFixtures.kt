package app.koyomi.android

import android.content.Context
import android.net.Uri
import app.koyomi.shared.reader.EpubReadingDirection
import app.koyomi.shared.reader.EpubReadingMode
import app.koyomi.shared.reader.MangaBackgroundColor
import app.koyomi.shared.reader.MangaPageLayout
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaReadingMode
import app.koyomi.shared.reader.ReaderBackgroundColor
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
internal data class VisualReaderFixtures(
    val schemaVersion: Int,
    val epub: VisualEpubFixture,
    val manga: VisualMangaFixture,
)

@Serializable
internal data class VisualEpubFixture(
    val scenarioId: String,
    val fixtureId: String,
    val bookId: String,
    val title: String,
    val author: String,
    val contentRevision: String,
    val selectedChapterId: String,
    val selectedChapterTitle: String,
    val chapters: List<VisualReaderContentFixture>,
    val paragraphs: List<String>,
    val appearance: VisualEpubAppearanceFixture,
)

@Serializable
internal data class VisualMangaFixture(
    val scenarioId: String,
    val fixtureId: String,
    val bookId: String,
    val title: String,
    val author: String,
    val contentRevision: String,
    val selectedVolumeId: String,
    val selectedVolumeTitle: String,
    val volumes: List<VisualReaderContentFixture>,
    val pages: List<VisualMangaPageFixture>,
    val appearance: VisualMangaAppearanceFixture,
)

@Serializable
internal data class VisualReaderContentFixture(
    val id: String,
    val title: String,
    val majorTitle: String,
    val order: Int,
    val pageCount: Int,
)

@Serializable
internal data class VisualMangaPageFixture(
    val index: Int,
    val width: Int,
    val height: Int,
    val sourcePageIndexes: List<Int>,
    val imageAsset: String,
)

@Serializable
internal data class VisualEpubAppearanceFixture(
    val readingDirection: EpubReadingDirection,
    val readingMode: EpubReadingMode,
    val backgroundColor: ReaderBackgroundColor,
)

@Serializable
internal data class VisualMangaAppearanceFixture(
    val readingMode: MangaReadingMode,
    val pageLayoutMode: MangaPageLayout,
    val pageTurnDirection: MangaReadingDirection,
    val backgroundColor: MangaBackgroundColor,
    val pageScale: Int,
    val doublePageIncludesCover: Boolean,
)

internal fun Context.loadVisualReaderFixtures(): VisualReaderFixtures =
    assets.open(ReaderVisualFixtureFileName)
        .bufferedReader()
        .use { reader ->
            Json.decodeFromString<VisualReaderFixtures>(reader.readText())
        }
        .also { fixtures ->
            check(fixtures.schemaVersion == ReaderVisualFixtureSchemaVersion)
            check(fixtures.epub.scenarioId == ReaderVisualEpubScenario)
            check(fixtures.manga.scenarioId == ReaderVisualMangaScenario)
        }

internal fun Context.loadVisualReaderResource(pathOrUrl: String): ByteArray {
    val path = Uri.parse(pathOrUrl).getQueryParameter("path") ?: pathOrUrl.substringAfterLast('/')
    return assets.open(path).use { it.readBytes() }
}

internal const val ReaderVisualEpubScenario = "reader-overlay"
internal const val ReaderVisualMangaScenario = "manga-reader-overlay"

private const val ReaderVisualFixtureFileName = "reader-visual-fixtures.json"
private const val ReaderVisualFixtureSchemaVersion = 1
