package app.koyomi.android

import app.koyomi.shared.reader.ReaderPosition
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
    private var debounceJob: Job? = null
    private var saveJob: Job? = null
    private var refreshJob: Job? = null
    private var pendingPosition: ReaderPosition? = null
    private var latestLocalPosition: ReaderPosition? = null
    private var serverProgressUpdatedAt: String? = null
    private var hasLoadedServerProgressVersion = false
    private var ignoredRemoteProgressKey: String? = null
    private var lastProjectionRefreshKey: String? = null
    private var refreshProjectionWhenIdle = false

    val latestPosition: ReaderPosition?
        get() = latestLocalPosition

    val serverUpdatedAt: String?
        get() = serverProgressUpdatedAt

    fun switchBook(bookId: String) {
        if (activeBookId == bookId) return
        debounceJob?.cancel()
        debounceJob = null
        refreshJob?.cancel()
        refreshJob = null
        pendingPosition = null
        activeBookId = bookId
        latestLocalPosition = null
        serverProgressUpdatedAt = null
        hasLoadedServerProgressVersion = false
        ignoredRemoteProgressKey = null
    }

    fun restoreBaseline(position: ReaderPosition?, updatedAt: String?) {
        latestLocalPosition = position
        serverProgressUpdatedAt = updatedAt ?: position?.updatedAt
        hasLoadedServerProgressVersion =
            hasLoadedServerProgressVersion || serverProgressUpdatedAt != null
    }

    fun recordLoadedServerProgress(progress: ReaderPosition?) {
        hasLoadedServerProgressVersion = true
        serverProgressUpdatedAt = progress?.updatedAt
    }

    fun refresh(bookId: String, currentRevision: String?, restoredPosition: ReaderPosition?) {
        if (refreshJob?.isActive == true) return
        refreshJob = scope.launch {
            val result = runCatching { loadReadingProgress(bookId) }
            if (result.isFailure || activeBookId != bookId) return@launch
            val remote = result.getOrNull()
            hasLoadedServerProgressVersion = true
            val local = latestLocalPosition ?: restoredPosition
            if (remote == null) {
                serverProgressUpdatedAt = null
                local?.let(::queueImmediateSave)
                return@launch
            }
            val isUpdated = remote.updatedAt.isNewerThan(serverProgressUpdatedAt) ||
                remote.contentRevision != currentRevision
            if (!isUpdated) {
                if (!remote.sameLocationAs(local)) local?.let(::queueImmediateSave)
                return@launch
            }
            if (remote.sameLocationAs(local)) {
                adoptServerVersion(remote)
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
        adoptServerVersion(remote)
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

    fun flush() {
        if (pendingPosition != null || saveJob?.isActive == true) {
            refreshProjectionWhenIdle = true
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

    private fun adoptServerVersion(progress: ReaderPosition) {
        serverProgressUpdatedAt = progress.updatedAt
        hasLoadedServerProgressVersion = true
        latestLocalPosition = progress
        persistLocalPosition(progress, serverProgressUpdatedAt)
    }

    private fun startSave() {
        if (saveJob?.isActive == true || currentSuggestion() != null) return
        val position = pendingPosition ?: return
        pendingPosition = null
        val job = scope.launch(start = CoroutineStart.LAZY) {
            if (!ensureServerVersion(position)) return@launch
            runCatching { saveReadingProgress(position, serverProgressUpdatedAt) }
                .onSuccess { savedPosition ->
                    if (activeBookId == savedPosition.bookId) {
                        serverProgressUpdatedAt = savedPosition.updatedAt
                        hasLoadedServerProgressVersion = true
                        val isCurrentReader = onSavedPosition(savedPosition)
                        persistLocalPosition(savedPosition, serverProgressUpdatedAt)
                        refreshProjection(savedPosition, isCurrentReader)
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

    private suspend fun ensureServerVersion(position: ReaderPosition): Boolean {
        if (hasLoadedServerProgressVersion) return true
        val result = runCatching { loadReadingProgress(position.bookId) }
        if (result.isFailure || activeBookId != position.bookId) return false
        hasLoadedServerProgressVersion = true
        val remote = result.getOrNull()
        serverProgressUpdatedAt = remote?.updatedAt
        if (remote == null) return true
        if (remote.sameLocationAs(latestLocalPosition)) return true
        if (remote.remoteProgressKey() != ignoredRemoteProgressKey) showSuggestion(remote)
        return false
    }

    private suspend fun refreshProjection(
        position: ReaderPosition,
        isCurrentReader: Boolean,
    ) {
        val isTerminal = position.contentProgress == 1f || position.bookProgress == 1f
        val isForcedRefresh = refreshProjectionWhenIdle && pendingPosition == null
        if (isCurrentReader && !isTerminal && !isForcedRefresh) return
        val key = "${position.bookId}:${position.contentId}:${position.contentRevision}:" +
            "${position.contentProgress}:${position.bookProgress}"
        if (lastProjectionRefreshKey == key) return
        lastProjectionRefreshKey = key
        if (isForcedRefresh) refreshProjectionWhenIdle = false
        onProgressProjectionChanged()
    }
}

private fun String?.isNewerThan(other: String?): Boolean =
    this != null && (other == null || this > other)

private fun ReaderPosition.sameLocationAs(other: ReaderPosition?): Boolean =
    other != null &&
        bookId == other.bookId &&
        contentId == other.contentId &&
        contentRevision == other.contentRevision &&
        anchorIndex == other.anchorIndex &&
        anchorOffsetPx == other.anchorOffsetPx &&
        contentProgress == other.contentProgress &&
        bookProgress == other.bookProgress

private fun ReaderPosition.remoteProgressKey(): String =
    "$contentRevision:$contentId:$anchorIndex:$anchorOffsetPx:$updatedAt"
