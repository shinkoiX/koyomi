package app.koyomi.android

import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.MangaReaderRequestOptions
import app.koyomi.shared.reader.ReaderPosition

internal data class ReaderDiskSnapshot(
    val bookId: String,
    val bookType: CatalogBookType,
    val position: ReaderPosition?,
    val serverUpdatedAt: String?,
    val savedAtMillis: Long,
    val epubReaders: List<EpubReaderDto> = emptyList(),
    val mangaReader: MangaReaderDto? = null,
    val mangaImages: Map<Int, ByteArray> = emptyMap(),
    val mangaImageIndexes: Set<Int> = emptySet(),
    val mangaOptions: MangaReaderRequestOptions = DefaultMangaReaderRequestOptions,
)

internal interface ReaderSnapshotRepository {
    suspend fun prepare(serverId: String, bookId: String, bookType: CatalogBookType)

    suspend fun read(serverId: String, bookId: String): ReaderDiskSnapshot?

    suspend fun savePosition(
        serverId: String,
        bookType: CatalogBookType,
        position: ReaderPosition,
        serverUpdatedAt: String?,
    )

    suspend fun saveEpubContent(
        serverId: String,
        readers: List<EpubReaderDto>,
        resources: Map<String, ByteArray>,
        retainedResourcePaths: Set<String>,
    )

    suspend fun saveMangaContent(
        serverId: String,
        reader: MangaReaderDto,
        options: MangaReaderRequestOptions,
        images: Map<Int, ByteArray>,
        retainedPageIndexes: Set<Int>,
    )

    suspend fun loadMangaPage(
        serverId: String,
        bookId: String,
        contentRevision: String,
        volumeId: String,
        options: MangaReaderRequestOptions,
        pageIndex: Int,
    ): ByteArray?

    suspend fun loadEpubResource(
        serverId: String,
        bookId: String,
        contentRevision: String,
        path: String,
    ): ByteArray?

    suspend fun clear()
}

internal object NoOpReaderSnapshotRepository : ReaderSnapshotRepository {
    override suspend fun prepare(serverId: String, bookId: String, bookType: CatalogBookType) = Unit

    override suspend fun read(serverId: String, bookId: String): ReaderDiskSnapshot? = null

    override suspend fun savePosition(
        serverId: String,
        bookType: CatalogBookType,
        position: ReaderPosition,
        serverUpdatedAt: String?,
    ) = Unit

    override suspend fun saveEpubContent(
        serverId: String,
        readers: List<EpubReaderDto>,
        resources: Map<String, ByteArray>,
        retainedResourcePaths: Set<String>,
    ) = Unit

    override suspend fun saveMangaContent(
        serverId: String,
        reader: MangaReaderDto,
        options: MangaReaderRequestOptions,
        images: Map<Int, ByteArray>,
        retainedPageIndexes: Set<Int>,
    ) = Unit

    override suspend fun loadMangaPage(
        serverId: String,
        bookId: String,
        contentRevision: String,
        volumeId: String,
        options: MangaReaderRequestOptions,
        pageIndex: Int,
    ): ByteArray? = null

    override suspend fun loadEpubResource(
        serverId: String,
        bookId: String,
        contentRevision: String,
        path: String,
    ): ByteArray? = null

    override suspend fun clear() = Unit
}
