package app.koyomi.android

import app.koyomi.shared.network.KoyomiApiException
import app.koyomi.shared.reader.ReaderPosition
import kotlin.math.abs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

internal class ReaderProgressSyncController(
    private val scope: CoroutineScope,
    private val loadReadingProgress: suspend (String) -> ReaderPosition?,
    private val saveReadingProgress: suspend (ReaderPosition, String?) -> ReaderPosition,
    private val scheduleLocalPosition: (ReaderPosition, String?) -> Unit,
    private val persistLocalPosition: (ReaderPosition, String?) -> Unit,
    private val currentSuggestion: () -> ReaderPosition?,
    private val showSuggestion: (ReaderPosition?) -> Unit,
    private val onSavedPosition: (ReaderPosition) -> Boolean,
    private val onProgressProjectionChanged: suspend () -> Unit,
    private val saveDelayMillis: Long,
) {
    private var activeBookId: String? = null
    private var acknowledged: ReaderPosition? = null
    private var finishing = false
    private var debounceJob: Job? = null
    private var saveJob: Job? = null
    private var refreshJob: Job? = null
    private var pendingPosition: ReaderPosition? = null
    private var latestLocalPosition: ReaderPosition? = null
    private var serverProgressUpdatedAt: String? = null
    private var hasLoadedServerProgressVersion = false
    private var allowAdoptServerVersionOnFirstSave = false
    private var ignoredRemoteProgressKey: String? = null
    private var projectionNeedsRefresh = false
    private var refreshProjectionWhenIdle = false

    val latestPosition: ReaderPosition?
        get() = latestLocalPosition

    val serverUpdatedAt: String?
        get() = serverProgressUpdatedAt

    fun switchBook(bookId: String, explicitContentTarget: Boolean = false) {
        if (activeBookId == bookId) return
        debounceJob?.cancel()
        debounceJob = null
        refreshJob?.cancel()
        refreshJob = null
        pendingPosition = null
        activeBookId = bookId
        acknowledged = null
        latestLocalPosition = null
        serverProgressUpdatedAt = null
        hasLoadedServerProgressVersion = false
        allowAdoptServerVersionOnFirstSave = explicitContentTarget
        ignoredRemoteProgressKey = null
    }

    fun restoreBaseline(position: ReaderPosition?, updatedAt: String?) {
        latestLocalPosition = position
        val candidateUpdatedAt = updatedAt ?: position?.updatedAt
        if (candidateUpdatedAt != null && candidateUpdatedAt.isNewerThan(serverProgressUpdatedAt)) {
            serverProgressUpdatedAt = candidateUpdatedAt
        }
        hasLoadedServerProgressVersion =
            hasLoadedServerProgressVersion || serverProgressUpdatedAt != null
    }

    fun recordLoadedServerProgress(progress: ReaderPosition?) {
        hasLoadedServerProgressVersion = true
        allowAdoptServerVersionOnFirstSave = false
        serverProgressUpdatedAt = progress?.updatedAt
    }

    fun refresh(bookId: String, currentRevision: String?, restoredPosition: ReaderPosition?) {
        if (currentRevision == null || refreshJob?.isActive == true) return
        refreshJob = scope.launch {
            saveJob?.join()
            if (activeBookId != bookId) return@launch
            val result = runCatching { loadReadingProgress(bookId) }
            if (result.isFailure || activeBookId != bookId) return@launch
            val remote = result.getOrNull()
            val shouldAdoptBaseline = !hasLoadedServerProgressVersion && allowAdoptServerVersionOnFirstSave
            hasLoadedServerProgressVersion = true
            allowAdoptServerVersionOnFirstSave = false
            val local = latestLocalPosition ?: restoredPosition
            if (remote == null) {
                serverProgressUpdatedAt = null
                local?.let(::queueImmediateSave)
                return@launch
            }
            if (shouldAdoptBaseline) {
                serverProgressUpdatedAt = remote.updatedAt
                local?.let {
                    persistLocalPosition(it, serverProgressUpdatedAt)
                    if (!remote.sameLocationAs(it)) queueImmediateSave(it)
                }
                return@launch
            }
            val isUpdated = remote.updatedAt.isNewerThan(serverProgressUpdatedAt) ||
                remote.contentRevision != currentRevision
            if (!isUpdated) {
                if (!remote.matchesReadingLocation(local)) local?.let(::queueImmediateSave)
                return@launch
            }
            if (remote.matchesReadingLocation(local)) {
                adoptServerVersion(remote, replaceLocalPosition = local == null)
                return@launch
            }
            if (remote.remoteProgressKey() != ignoredRemoteProgressKey) {
                showSuggestion(remote)
            }
        }
    }

    fun acceptSuggestion(): ReaderPosition? {
        val remote = currentSuggestion() ?: return null
        debounceJob?.cancel()
        debounceJob = null
        pendingPosition = null
        ignoredRemoteProgressKey = null
        adoptServerVersion(remote, replaceLocalPosition = true)
        showSuggestion(null)
        return remote
    }

    fun keepLocalPosition(restoredPosition: ReaderPosition?) {
        val remote = currentSuggestion() ?: return
        val local = latestLocalPosition ?: restoredPosition
        ignoredRemoteProgressKey = remote.remoteProgressKey()
        serverProgressUpdatedAt = remote.updatedAt
        hasLoadedServerProgressVersion = true
        showSuggestion(null)
        if (local != null) {
            persistLocalPosition(local, serverProgressUpdatedAt)
            if (local.contentRevision == remote.contentRevision) {
                pendingPosition = local
                startSave()
            }
        }
    }

    fun update(position: ReaderPosition) {
        if (finishing) return
        if (position.sameLocationAs(pendingPosition) || position.sameLocationAs(latestLocalPosition)) {
            return
        }
        latestLocalPosition = position
        scheduleLocalPosition(position, serverProgressUpdatedAt)
        pendingPosition = position
        debounceJob?.cancel()
        val job = scope.launch(start = CoroutineStart.LAZY) {
            delay(saveDelayMillis)
            debounceJob = null
            startSave()
        }
        debounceJob = job
        job.start()
    }

    suspend fun finishBook(position: ReaderPosition): Boolean {
        if (finishing || position.bookId != activeBookId || currentSuggestion() != null) return false
        val terminal = position.copy(contentProgress = 1f, bookProgress = 1f)
        finishing = true
        acknowledged = null
        try {
            latestLocalPosition = terminal
            pendingPosition = terminal
            flush()
            // An earlier save can schedule the terminal one from its completion callback.
            while (true) {
                val job = saveJob ?: break
                job.join()
            }
            return terminal.sameLocationAs(acknowledged) && currentSuggestion() == null
        } finally {
            finishing = false
        }
    }

    fun flush() {
        if (pendingPosition != null || saveJob?.isActive == true) {
            refreshProjectionWhenIdle = true
        } else if (projectionNeedsRefresh) {
            projectionNeedsRefresh = false
            scope.launch { onProgressProjectionChanged() }
        }
        debounceJob?.cancel()
        debounceJob = null
        latestLocalPosition?.let { persistLocalPosition(it, serverProgressUpdatedAt) }
        startSave()
    }

    fun cancelRefresh() {
        refreshJob?.cancel()
        refreshJob = null
    }

    private fun queueImmediateSave(position: ReaderPosition) {
        pendingPosition = position
        startSave()
    }

    private fun adoptServerVersion(progress: ReaderPosition, replaceLocalPosition: Boolean) {
        serverProgressUpdatedAt = progress.updatedAt
        hasLoadedServerProgressVersion = true
        allowAdoptServerVersionOnFirstSave = false
        val persistedPosition = if (replaceLocalPosition || latestLocalPosition == null) {
            latestLocalPosition = progress
            progress
        } else {
            latestLocalPosition!!
        }
        persistLocalPosition(persistedPosition, serverProgressUpdatedAt)
    }

    private fun startSave() {
        if (saveJob?.isActive == true || currentSuggestion() != null) return
        val position = pendingPosition ?: return
        pendingPosition = null
        val job = scope.launch(start = CoroutineStart.LAZY) {
            if (!ensureServerVersion(position)) return@launch
            val expectedVersion = serverProgressUpdatedAt
            runCatching { saveReadingProgress(position, expectedVersion) }
                .onSuccess { savedPosition ->
                    if (activeBookId == savedPosition.bookId) {
                        acknowledged = savedPosition
                        serverProgressUpdatedAt = savedPosition.updatedAt
                        hasLoadedServerProgressVersion = true
                        allowAdoptServerVersionOnFirstSave = false
                        val isCurrentReader = onSavedPosition(savedPosition)
                        persistLocalPosition(latestLocalPosition ?: savedPosition, serverProgressUpdatedAt)
                        refreshProjection(savedPosition, isCurrentReader)
                    }
                }
                .onFailure { error ->
                    if (
                        activeBookId == position.bookId &&
                        error is KoyomiApiException &&
                        error.statusCode == HttpConflictStatusCode
                    ) {
                        reconcileWriteConflict(position, expectedVersion)
                    }
                }
        }
        saveJob = job
        job.invokeOnCompletion {
            if (saveJob === job) saveJob = null
            if (pendingPosition != null && debounceJob == null) startSave()
        }
        job.start()
    }

    private suspend fun reconcileWriteConflict(position: ReaderPosition, expectedVersion: String?) {
        val result = runCatching { loadReadingProgress(position.bookId) }
        if (result.isFailure || activeBookId != position.bookId) return
        val remote = result.getOrNull()
        hasLoadedServerProgressVersion = true
        allowAdoptServerVersionOnFirstSave = false
        if (remote == null) {
            serverProgressUpdatedAt = null
            // A conflict with an already-null version cannot be resolved by replaying it.
            if (expectedVersion != null) pendingPosition = latestLocalPosition ?: position
            return
        }
        val local = latestLocalPosition ?: position
        if (remote.matchesReadingLocation(local)) {
            adoptServerVersion(remote, replaceLocalPosition = false)
            return
        }
        if (remote.remoteProgressKey() != ignoredRemoteProgressKey) {
            showSuggestion(remote)
        }
    }

    private suspend fun ensureServerVersion(position: ReaderPosition): Boolean {
        if (hasLoadedServerProgressVersion) return true
        val result = runCatching { loadReadingProgress(position.bookId) }
        if (result.isFailure || activeBookId != position.bookId) return false
        hasLoadedServerProgressVersion = true
        val shouldAdoptOnFirstSave = allowAdoptServerVersionOnFirstSave
        allowAdoptServerVersionOnFirstSave = false
        val remote = result.getOrNull()
        serverProgressUpdatedAt = remote?.updatedAt
        if (remote == null || shouldAdoptOnFirstSave) return true
        if (remote.matchesReadingLocation(latestLocalPosition)) return true
        if (remote.remoteProgressKey() != ignoredRemoteProgressKey) showSuggestion(remote)
        return false
    }

    private suspend fun refreshProjection(
        position: ReaderPosition,
        isCurrentReader: Boolean,
    ) {
        val isTerminal = position.contentProgress == 1f || position.bookProgress == 1f
        val isForcedRefresh = refreshProjectionWhenIdle && pendingPosition == null
        projectionNeedsRefresh = isCurrentReader && !isTerminal && !isForcedRefresh
        if (projectionNeedsRefresh) return
        if (isForcedRefresh) refreshProjectionWhenIdle = false
        onProgressProjectionChanged()
    }
}

private const val HttpConflictStatusCode = 409
private const val LocalAnchorOffsetTolerancePx = 1f
private const val LocalProgressTolerance = 0.0005f
private const val RemoteProgressMatchTolerance = 0.01f

private fun String?.isNewerThan(other: String?): Boolean =
    this != null && (other == null || this > other)

private fun ReaderPosition.sameLocationAs(other: ReaderPosition?): Boolean =
    other != null &&
        bookId == other.bookId &&
        contentId == other.contentId &&
        contentRevision == other.contentRevision &&
        anchorIndex == other.anchorIndex &&
        abs(anchorOffsetPx - other.anchorOffsetPx) <= LocalAnchorOffsetTolerancePx &&
        abs(contentProgress - other.contentProgress) <= LocalProgressTolerance &&
        abs(bookProgress - other.bookProgress) <= LocalProgressTolerance

private fun ReaderPosition.matchesReadingLocation(other: ReaderPosition?): Boolean =
    other != null &&
        bookId == other.bookId &&
        contentId == other.contentId &&
        contentRevision == other.contentRevision &&
        anchorIndex == other.anchorIndex &&
        abs(contentProgress - other.contentProgress) <= RemoteProgressMatchTolerance &&
        abs(bookProgress - other.bookProgress) <= RemoteProgressMatchTolerance

private fun ReaderPosition.remoteProgressKey(): String =
    "$contentRevision:$contentId:$anchorIndex:$anchorOffsetPx:$updatedAt"
