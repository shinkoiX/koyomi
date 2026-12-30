package app.koyomi.android

import app.koyomi.shared.network.EpubReaderDto
import app.koyomi.shared.network.MangaReaderDto
import app.koyomi.shared.reader.ReaderPosition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch

internal class ReaderLocalSnapshotController(
    private val scope: CoroutineScope,
    private val serverId: () -> String?,
    private val repository: ReaderSnapshotRepository,
) {
    private var positionSaveJob: Job? = null

    suspend fun open(request: ReaderContentRequest): ReaderDiskSnapshot? {
        val currentServerId = serverId() ?: return null
        currentCoroutineContext().ensureActive()
        val snapshot = runCatching {
            repository.read(currentServerId, request.bookId)
        }.onFailure { if (it is CancellationException) throw it }.getOrNull()
        currentCoroutineContext().ensureActive()
        runCatching {
            repository.prepare(currentServerId, request.bookId, request.bookType)
        }.onFailure { if (it is CancellationException) throw it }
        return snapshot?.takeIf { it.bookType == request.bookType }
    }

    suspend fun loadEpubResource(
        request: ReaderContentRequest,
        contentRevision: String,
        path: String,
    ): ByteArray? {
        val currentServerId = serverId() ?: return null
        return repository.loadEpubResource(
            serverId = currentServerId,
            bookId = request.bookId,
            contentRevision = contentRevision,
            path = path,
        )
    }

    suspend fun loadMangaPage(
        request: ReaderContentRequest,
        reader: MangaReaderDto,
        pageIndex: Int,
    ): ByteArray? {
        val currentServerId = serverId() ?: return null
        return repository.loadMangaPage(
            serverId = currentServerId,
            bookId = request.bookId,
            contentRevision = reader.contentRevision,
            volumeId = reader.selectedVolumeId,
            options = request.mangaOptions,
            pageIndex = pageIndex,
        )
    }

    fun schedulePosition(
        request: ReaderContentRequest,
        position: ReaderPosition,
        serverUpdatedAt: String?,
    ) {
        positionSaveJob?.cancel()
        launchPositionSave(
            request = request,
            position = position,
            serverUpdatedAt = serverUpdatedAt,
            delayMillis = PositionSaveDelayMillis,
        )
    }

    fun persistPosition(
        request: ReaderContentRequest,
        position: ReaderPosition,
        serverUpdatedAt: String?,
    ) {
        positionSaveJob?.cancel()
        launchPositionSave(request, position, serverUpdatedAt, delayMillis = 0)
    }

    fun cancelPendingPositionSave() {
        positionSaveJob?.cancel()
        positionSaveJob = null
    }

    fun saveEpubContent(
        readers: List<EpubReaderDto>,
        resources: Map<String, ByteArray>,
        retainedResourcePaths: Set<String>,
    ) {
        val currentServerId = serverId() ?: return
        scope.launch {
            runCatching {
                repository.saveEpubContent(
                    currentServerId,
                    readers,
                    resources,
                    retainedResourcePaths,
                )
            }
        }
    }

    fun saveMangaContent(
        request: ReaderContentRequest,
        reader: MangaReaderDto,
        images: Map<Int, ByteArray>,
        retainedPageIndexes: Set<Int>,
    ) {
        val currentServerId = serverId() ?: return
        scope.launch {
            runCatching {
                repository.saveMangaContent(
                    serverId = currentServerId,
                    reader = reader,
                    options = request.mangaOptions,
                    images = images,
                    retainedPageIndexes = retainedPageIndexes,
                )
            }
        }
    }

    private fun launchPositionSave(
        request: ReaderContentRequest,
        position: ReaderPosition,
        serverUpdatedAt: String?,
        delayMillis: Long,
    ) {
        val currentServerId = serverId() ?: return
        val job = scope.launch(start = CoroutineStart.LAZY) {
            if (delayMillis > 0) delay(delayMillis)
            runCatching {
                repository.savePosition(
                    serverId = currentServerId,
                    bookType = request.bookType,
                    position = position,
                    serverUpdatedAt = serverUpdatedAt,
                )
            }
        }
        positionSaveJob = job
        job.invokeOnCompletion {
            if (positionSaveJob === job) positionSaveJob = null
        }
        job.start()
    }
}

private const val PositionSaveDelayMillis = 1_500L
