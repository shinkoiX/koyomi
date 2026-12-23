package app.koyomi.android.data

import android.content.Context
import app.koyomi.android.DefaultMangaReaderRequestOptions
import app.koyomi.android.ReaderDiskSnapshot
import app.koyomi.android.ReaderSnapshotRepository
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.MangaReadingDirection
import app.koyomi.shared.reader.MangaResolvedPageLayout
import app.koyomi.shared.reader.ReaderPosition
import java.io.File
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

internal class FileReaderSnapshotRepository(
    private val stateDirectory: File,
    private val contentDirectory: File,
    private val dispatcher: CoroutineDispatcher = Dispatchers.IO,
) : ReaderSnapshotRepository {
    constructor(
        context: Context,
        dispatcher: CoroutineDispatcher = Dispatchers.IO,
    ) : this(
        stateDirectory = context.filesDir.resolve(StateDirectoryName),
        contentDirectory = context.cacheDir.resolve(ContentDirectoryName),
        dispatcher = dispatcher,
    )

    private val mutex = Mutex()
    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    override suspend fun prepare(serverId: String, bookId: String, bookType: CatalogBookType) {
        withRepositoryLock {
            prepareLocked(StoredReaderIdentity(serverId, bookId, bookType.name))
        }
    }

    override suspend fun read(serverId: String, bookId: String): ReaderDiskSnapshot? =
        withRepositoryLock {
            val identity = readJson<StoredReaderIdentity>(stateDirectory.resolve(IdentityFileName))
                ?.takeIf { it.serverId == serverId && it.bookId == bookId }
                ?: return@withRepositoryLock null
            val position = readJson<StoredReaderPosition>(stateDirectory.resolve(PositionFileName))
                ?.takeIf { it.bookId == bookId }
            val bookType = CatalogBookType.valueOf(identity.bookType)

            when (bookType) {
                CatalogBookType.Epub -> {
                    val content = readJson<StoredEpubContent>(
                        contentDirectory.resolve(EpubContentFileName),
                    )?.takeIf { it.serverId == serverId && it.bookId == bookId }
                    ReaderDiskSnapshot(
                        bookId = bookId,
                        bookType = bookType,
                        position = position?.toReaderPosition(),
                        serverUpdatedAt = position?.serverUpdatedAt,
                        savedAtMillis = position?.savedAtMillis ?: 0,
                        epubReaders = content?.readers.orEmpty(),
                    )
                }
                CatalogBookType.Manga -> {
                    val content = readJson<StoredMangaContent>(
                        contentDirectory.resolve(MangaContentFileName),
                    )?.takeIf { it.serverId == serverId && it.bookId == bookId }
                    ReaderDiskSnapshot(
                        bookId = bookId,
                        bookType = bookType,
                        position = position?.toReaderPosition(),
                        serverUpdatedAt = position?.serverUpdatedAt,
                        savedAtMillis = position?.savedAtMillis ?: 0,
                        mangaReader = content?.reader,
                        mangaImages = content?.reader
                            ?.let { reader -> readInitialMangaImage(reader, position) }
                            .orEmpty(),
                        mangaImageIndexes = readMangaImageIndexes(),
                        mangaOptions = content?.options?.toRequestOptions()
                            ?: DefaultMangaReaderRequestOptions,
                    )
                }
            }
        }

    override suspend fun savePosition(
        serverId: String,
        bookType: CatalogBookType,
        position: ReaderPosition,
        serverUpdatedAt: String?,
    ) {
        withRepositoryLock {
            if (!isPreparedLocked(serverId, position.bookId, bookType)) return@withRepositoryLock
            writeJson(
                stateDirectory.resolve(PositionFileName),
                StoredReaderPosition.from(position, serverUpdatedAt),
            )
        }
    }

    override suspend fun saveEpubContent(
        serverId: String,
        readers: List<EpubReaderDto>,
        resources: Map<String, ByteArray>,
        retainedResourcePaths: Set<String>,
    ) {
        val current = readers.firstOrNull() ?: return
        withRepositoryLock {
            if (!isPreparedLocked(serverId, current.bookId, CatalogBookType.Epub)) {
                return@withRepositoryLock
            }
            writeJson(
                contentDirectory.resolve(EpubContentFileName),
                StoredEpubContent(serverId, current.bookId, readers),
            )
            val assetDirectory = epubAssetDirectory(current.contentRevision)
            val retainedFiles = retainedResourcePaths.mapTo(mutableSetOf(), String::digest)
            resources.forEach { (path, bytes) ->
                val target = assetDirectory.resolve(path.digest())
                if (!target.exists()) writeBytes(target, bytes)
            }
            contentDirectory.resolve(EpubAssetsDirectoryName).listFiles()
                .orEmpty()
                .filterNot { it == assetDirectory }
                .forEach(File::deleteRecursively)
            assetDirectory.listFiles().orEmpty()
                .filterNot { it.name in retainedFiles }
                .forEach(File::delete)
        }
    }

    override suspend fun saveMangaContent(
        serverId: String,
        reader: MangaReaderDto,
        options: MangaReaderRequestOptions,
        images: Map<Int, ByteArray>,
        retainedPageIndexes: Set<Int>,
    ) {
        withRepositoryLock {
            if (!isPreparedLocked(serverId, reader.bookId, CatalogBookType.Manga)) {
                return@withRepositoryLock
            }
            val previous = readJson<StoredMangaContent>(
                contentDirectory.resolve(MangaContentFileName),
            )
            if (
                previous == null ||
                previous.reader.contentRevision != reader.contentRevision ||
                previous.reader.selectedVolumeId != reader.selectedVolumeId ||
                previous.options.toRequestOptions() != options
            ) {
                contentDirectory.resolve(MangaPagesDirectoryName).deleteRecursively()
            }
            writeJson(
                contentDirectory.resolve(MangaContentFileName),
                StoredMangaContent(
                    serverId = serverId,
                    bookId = reader.bookId,
                    options = StoredMangaOptions.from(options),
                    reader = reader,
                ),
            )
            val pageDirectory = contentDirectory.resolve(MangaPagesDirectoryName)
            val retainedFiles = retainedPageIndexes.mapTo(mutableSetOf(), Int::toString)
            images.forEach { (index, bytes) ->
                val target = pageDirectory.resolve(index.toString())
                if (!target.exists()) writeBytes(target, bytes)
            }
            pageDirectory.listFiles().orEmpty()
                .filterNot { it.name in retainedFiles }
                .forEach(File::delete)
        }
    }

    override suspend fun loadMangaPage(
        serverId: String,
        bookId: String,
        contentRevision: String,
        volumeId: String,
        options: MangaReaderRequestOptions,
        pageIndex: Int,
    ): ByteArray? = withRepositoryLock {
        val identity = readJson<StoredReaderIdentity>(stateDirectory.resolve(IdentityFileName))
        val content = readJson<StoredMangaContent>(
            contentDirectory.resolve(MangaContentFileName),
        )
        if (
            identity?.serverId != serverId ||
            identity.bookId != bookId ||
            content?.reader?.contentRevision != contentRevision ||
            content.reader.selectedVolumeId != volumeId ||
            content.options.toRequestOptions() != options
        ) {
            return@withRepositoryLock null
        }
        contentDirectory.resolve(MangaPagesDirectoryName).resolve(pageIndex.toString())
            .takeIf(File::isFile)
            ?.readBytes()
    }

    override suspend fun loadEpubResource(
        serverId: String,
        bookId: String,
        contentRevision: String,
        path: String,
    ): ByteArray? = withRepositoryLock {
        val identity = readJson<StoredReaderIdentity>(stateDirectory.resolve(IdentityFileName))
        if (identity?.serverId != serverId || identity.bookId != bookId) {
            return@withRepositoryLock null
        }
        epubAssetDirectory(contentRevision).resolve(path.digest())
            .takeIf(File::isFile)
            ?.readBytes()
    }

    override suspend fun clear() {
        withRepositoryLock {
            stateDirectory.deleteRecursively()
            contentDirectory.deleteRecursively()
        }
    }

    private fun prepareLocked(identity: StoredReaderIdentity) {
        val current = readJson<StoredReaderIdentity>(stateDirectory.resolve(IdentityFileName))
        if (current != identity) {
            stateDirectory.deleteRecursively()
            contentDirectory.deleteRecursively()
            writeJson(stateDirectory.resolve(IdentityFileName), identity)
        }
    }

    private fun isPreparedLocked(
        serverId: String,
        bookId: String,
        bookType: CatalogBookType,
    ): Boolean = readJson<StoredReaderIdentity>(stateDirectory.resolve(IdentityFileName)) ==
        StoredReaderIdentity(serverId, bookId, bookType.name)

    private fun readInitialMangaImage(
        reader: MangaReaderDto,
        position: StoredReaderPosition?,
    ): Map<Int, ByteArray> {
        val directory = contentDirectory.resolve(MangaPagesDirectoryName)
        val pageIndex = reader.pages.firstOrNull { page ->
            position?.anchorIndex?.let { it in page.sourcePageIndexes } == true
        }?.index ?: return emptyMap()
        return directory.resolve(pageIndex.toString())
            .takeIf(File::isFile)
            ?.readBytes()
            ?.let { mapOf(pageIndex to it) }
            .orEmpty()
    }

    private fun readMangaImageIndexes(): Set<Int> =
        contentDirectory.resolve(MangaPagesDirectoryName).listFiles()
            .orEmpty()
            .mapNotNullTo(mutableSetOf()) { file -> file.name.toIntOrNull() }

    private fun epubAssetDirectory(contentRevision: String): File =
        contentDirectory.resolve(EpubAssetsDirectoryName).resolve(contentRevision.digest())

    private suspend fun <T> withRepositoryLock(block: () -> T): T =
        withContext(dispatcher) { mutex.withLock { block() } }

    private inline fun <reified T> readJson(file: File): T? =
        file.takeIf(File::isFile)?.let { stored ->
            runCatching { json.decodeFromString<T>(stored.readText()) }.getOrNull()
        }

    private inline fun <reified T> writeJson(file: File, value: T) {
        writeBytes(file, json.encodeToString(value).encodeToByteArray())
    }

    private fun writeBytes(file: File, bytes: ByteArray) {
        val parentDirectory = checkNotNull(file.parentFile)
        parentDirectory.mkdirs()
        if (file.isFile && file.readBytes().contentEquals(bytes)) return
        val temporaryFile = parentDirectory.resolve("${file.name}.tmp")
        temporaryFile.writeBytes(bytes)
        Files.move(
            temporaryFile.toPath(),
            file.toPath(),
            StandardCopyOption.ATOMIC_MOVE,
            StandardCopyOption.REPLACE_EXISTING,
        )
    }
}

@Serializable
private data class StoredReaderIdentity(
    val serverId: String,
    val bookId: String,
    val bookType: String,
)

@Serializable
private data class StoredReaderPosition(
    val bookId: String,
    val contentId: String,
    val contentTitle: String,
    val contentRevision: String,
    val anchorIndex: Int,
    val anchorOffsetPx: Float,
    val contentProgress: Float,
    val bookProgress: Float,
    val serverUpdatedAt: String?,
    val savedAtMillis: Long,
) {
    fun toReaderPosition() = ReaderPosition(
        bookId = bookId,
        contentId = contentId,
        contentTitle = contentTitle,
        contentRevision = contentRevision,
        anchorIndex = anchorIndex,
        anchorOffsetPx = anchorOffsetPx,
        contentProgress = contentProgress,
        bookProgress = bookProgress,
        updatedAt = null,
    )

    companion object {
        fun from(position: ReaderPosition, serverUpdatedAt: String?) = StoredReaderPosition(
            bookId = position.bookId,
            contentId = position.contentId,
            contentTitle = position.contentTitle,
            contentRevision = position.contentRevision,
            anchorIndex = position.anchorIndex,
            anchorOffsetPx = position.anchorOffsetPx,
            contentProgress = position.contentProgress,
            bookProgress = position.bookProgress,
            serverUpdatedAt = serverUpdatedAt,
            savedAtMillis = System.currentTimeMillis(),
        )
    }
}

@Serializable
private data class StoredEpubContent(
    val serverId: String,
    val bookId: String,
    val readers: List<EpubReaderDto>,
)

@Serializable
private data class StoredMangaContent(
    val serverId: String,
    val bookId: String,
    val options: StoredMangaOptions,
    val reader: MangaReaderDto,
)

@Serializable
private data class StoredMangaOptions(
    val pageLayout: MangaResolvedPageLayout,
    val readingDirection: MangaReadingDirection,
    val includeCoverInDoublePage: Boolean,
) {
    fun toRequestOptions() = MangaReaderRequestOptions(
        pageLayout = pageLayout,
        readingDirection = readingDirection,
        includeCoverInDoublePage = includeCoverInDoublePage,
    )

    companion object {
        fun from(options: MangaReaderRequestOptions) = StoredMangaOptions(
            pageLayout = options.pageLayout,
            readingDirection = options.readingDirection,
            includeCoverInDoublePage = options.includeCoverInDoublePage,
        )
    }
}

private fun String.digest(): String = MessageDigest.getInstance("SHA-256")
    .digest(encodeToByteArray())
    .joinToString("") { byte -> "%02x".format(byte) }

private const val StateDirectoryName = "reader-resume"
private const val ContentDirectoryName = "reader-content"
private const val IdentityFileName = "identity.json"
private const val PositionFileName = "position.json"
private const val EpubContentFileName = "epub.json"
private const val EpubAssetsDirectoryName = "epub-assets"
private const val MangaContentFileName = "manga.json"
private const val MangaPagesDirectoryName = "manga-pages"
