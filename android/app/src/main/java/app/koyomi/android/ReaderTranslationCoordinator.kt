package app.koyomi.android

import app.koyomi.feature.reader.MaxReaderTranslationTasks
import app.koyomi.feature.reader.ReaderTranslationFlight
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.feature.reader.ReaderTranslationTask
import app.koyomi.feature.reader.ReaderTranslationTaskStatus
import app.koyomi.feature.reader.ReaderTranslationUiState
import app.koyomi.feature.reader.buildReaderTranslationTargetKey
import app.koyomi.feature.reader.formatReaderTranslationTaskLabel
import app.koyomi.feature.reader.shouldRemoveTranslationTaskOnDialogClose
import app.koyomi.feature.reader.trimReaderTranslationTasks
import app.koyomi.shared.reader.ReaderTranslationEvent
import app.koyomi.shared.reader.ReaderTranslationRequest
import app.koyomi.shared.reader.TranslationSettingsStatus
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

internal class ReaderTranslationCoordinator(
    private val scope: CoroutineScope,
    private val translateRequest: suspend (
        ReaderTranslationRequest,
        suspend (ReaderTranslationEvent) -> Unit,
    ) -> Unit,
    private val failureMessage: (Throwable) -> String,
    private val translationSettings: () -> TranslationSettingsStatus?,
    private val onStateChange: (ReaderTranslationUiState) -> Unit,
    private val nowMillis: () -> Long = System::currentTimeMillis,
) {
    private data class RunningTranslation(
        val token: Long,
        val job: Job,
        val thinkingBuffer: ReaderTranslationStreamBuffer,
        val textBuffer: ReaderTranslationStreamBuffer,
    )

    private var state = ReaderTranslationUiState()
    private val runningTasks = mutableMapOf<String, RunningTranslation>()
    private val taskTokens = mutableMapOf<String, Long>()
    private var nextTaskSequence = 0L
    private var nextTokenSequence = 0L

    fun currentState(): ReaderTranslationUiState = state

    fun translate(
        request: ReaderTranslationRequest,
        origin: ReaderTranslationOriginPoint? = null,
    ) {
        val targetKey = buildReaderTranslationTargetKey(request)
        val existingTask = state.tasks.firstOrNull { it.targetKey == targetKey }
        val startedAt = nowMillis()
        val defaultModel = resolveModel(request.model)

        if (existingTask != null) {
            when (existingTask.status) {
                ReaderTranslationTaskStatus.Streaming -> {
                    publish(appendFlight(state, existingTask.id, origin))
                    return
                }
                ReaderTranslationTaskStatus.Ready -> {
                    publish(state.copy(activeTaskId = existingTask.id))
                    return
                }
                ReaderTranslationTaskStatus.Error -> {
                    val nextModel = existingTask.selectedModel.ifEmpty { defaultModel }
                    val effectiveRequest = request.copy(model = nextModel.ifEmpty { null })
                    val updatedTasks = state.tasks.map { task ->
                        if (task.id == existingTask.id) {
                            task.copy(
                                request = effectiveRequest,
                                status = ReaderTranslationTaskStatus.Streaming,
                                selectedModel = nextModel,
                                text = "",
                                thinkingText = "",
                                error = null,
                                startedAtMillis = startedAt,
                                elapsedMillis = null,
                            )
                        } else {
                            task
                        }
                    }
                    publish(appendFlight(state.copy(tasks = updatedTasks), existingTask.id, origin))
                    startTaskStream(existingTask.id, effectiveRequest, startedAt)
                    return
                }
            }
        }

        val taskId = "translation-${++nextTaskSequence}"
        val effectiveRequest = request.copy(model = defaultModel.ifEmpty { null })
        val newTask = ReaderTranslationTask(
            id = taskId,
            targetKey = targetKey,
            label = formatReaderTranslationTaskLabel(effectiveRequest),
            request = effectiveRequest,
            status = ReaderTranslationTaskStatus.Streaming,
            selectedModel = defaultModel,
            createdAtMillis = startedAt,
            startedAtMillis = startedAt,
        )
        val trimmed = trimReaderTranslationTasks(
            tasks = state.tasks + newTask,
            maxTasks = MaxReaderTranslationTasks,
            protectedTaskId = state.activeTaskId,
        )
        trimmed.evictedIds.forEach(::abortTask)
        val nextFlights = state.flights.filterNot { it.taskId in trimmed.evictedIds }
        publish(
            appendFlight(
                state.copy(tasks = trimmed.tasks, flights = nextFlights),
                taskId,
                origin,
            ),
        )
        startTaskStream(taskId, effectiveRequest, startedAt)
    }

    fun openTask(taskId: String) {
        if (state.tasks.none { it.id == taskId }) return
        publish(state.copy(activeTaskId = taskId))
    }

    fun cancelTask(taskId: String) {
        abortTask(taskId)
        val nextTasks = state.tasks.filterNot { it.id == taskId }
        val nextFlights = state.flights.filterNot { it.taskId == taskId }
        val nextActiveId = state.activeTaskId.takeUnless { it == taskId }
        publish(
            state.copy(
                tasks = nextTasks,
                activeTaskId = nextActiveId,
                flights = nextFlights,
            ),
        )
    }

    fun closeDialog() {
        val activeTask = state.activeTask
        if (activeTask == null) {
            if (state.activeTaskId != null) {
                publish(state.copy(activeTaskId = null))
            }
            return
        }
        if (shouldRemoveTranslationTaskOnDialogClose(activeTask.status)) {
            abortTask(activeTask.id)
            publish(
                state.copy(
                    tasks = state.tasks.filterNot { it.id == activeTask.id },
                    activeTaskId = null,
                    flights = state.flights.filterNot { it.taskId == activeTask.id },
                ),
            )
        } else {
            publish(state.copy(activeTaskId = null))
        }
    }

    fun changeModel(taskId: String, model: String) {
        val target = state.tasks.firstOrNull { it.id == taskId } ?: return
        restartTask(target, model)
    }

    fun retryTask(taskId: String) {
        val target = state.tasks.firstOrNull { it.id == taskId } ?: return
        restartTask(target, target.selectedModel.ifEmpty { resolveModel(null) })
    }

    fun completeFlight(flightId: String) {
        val nextFlights = state.flights.filterNot { it.id == flightId }
        if (nextFlights.size != state.flights.size) {
            publish(state.copy(flights = nextFlights))
        }
    }

    fun clearAll() {
        val taskIds = runningTasks.keys.toList()
        taskIds.forEach(::abortTask)
        if (state != ReaderTranslationUiState()) {
            publish(ReaderTranslationUiState())
        }
    }

    private fun restartTask(target: ReaderTranslationTask, model: String) {
        val startedAt = nowMillis()
        val effectiveRequest = target.request.copy(model = model.ifEmpty { null })
        val updatedTasks = state.tasks.map { task ->
            if (task.id == target.id) {
                task.copy(
                    request = effectiveRequest,
                    status = ReaderTranslationTaskStatus.Streaming,
                    selectedModel = model,
                    text = "",
                    thinkingText = "",
                    error = null,
                    startedAtMillis = startedAt,
                    elapsedMillis = null,
                )
            } else {
                task
            }
        }
        publish(state.copy(tasks = updatedTasks))
        startTaskStream(target.id, effectiveRequest, startedAt)
    }

    private fun startTaskStream(
        taskId: String,
        request: ReaderTranslationRequest,
        startedAt: Long,
    ) {
        abortTask(taskId)
        val token = ++nextTokenSequence
        taskTokens[taskId] = token
        val thinkingBuffer = ReaderTranslationStreamBuffer(scope) { thinking ->
            if (isCurrentToken(taskId, token)) {
                updateTask(taskId) { it.copy(thinkingText = it.thinkingText + thinking) }
            }
        }
        val textBuffer = ReaderTranslationStreamBuffer(scope) { text ->
            if (isCurrentToken(taskId, token)) {
                updateTask(taskId) { it.copy(text = it.text + text) }
            }
        }
        val job = scope.launch {
            runCatching {
                translateRequest(request) { event ->
                    if (!isCurrentToken(taskId, token)) return@translateRequest
                    when (event) {
                        is ReaderTranslationEvent.Thinking -> thinkingBuffer.append(event.value)
                        is ReaderTranslationEvent.Text -> {
                            thinkingBuffer.flush()
                            textBuffer.append(event.value)
                        }
                        is ReaderTranslationEvent.Done -> {
                            thinkingBuffer.flush()
                            textBuffer.flush()
                            finishRunning(taskId, token)
                            updateTask(taskId) {
                                it.copy(
                                    status = ReaderTranslationTaskStatus.Ready,
                                    elapsedMillis = (nowMillis() - startedAt).coerceAtLeast(0L),
                                )
                            }
                        }
                        is ReaderTranslationEvent.Error -> {
                            thinkingBuffer.flush()
                            textBuffer.flush()
                            finishRunning(taskId, token)
                            updateTask(taskId) {
                                it.copy(
                                    status = ReaderTranslationTaskStatus.Error,
                                    elapsedMillis = null,
                                    error = event.message,
                                )
                            }
                        }
                    }
                }
            }.onFailure { error ->
                if (error is CancellationException) return@onFailure
                if (!isCurrentToken(taskId, token)) return@onFailure
                thinkingBuffer.flush()
                textBuffer.flush()
                finishRunning(taskId, token)
                updateTask(taskId) {
                    it.copy(
                        status = ReaderTranslationTaskStatus.Error,
                        elapsedMillis = null,
                        error = failureMessage(error),
                    )
                }
            }
        }
        if (job.isActive) {
            runningTasks[taskId] = RunningTranslation(
                token = token,
                job = job,
                thinkingBuffer = thinkingBuffer,
                textBuffer = textBuffer,
            )
        }
    }

    private fun isCurrentToken(taskId: String, token: Long): Boolean =
        taskTokens[taskId] == token

    private fun finishRunning(taskId: String, token: Long) {
        if (runningTasks[taskId]?.token == token) {
            runningTasks.remove(taskId)
        }
        if (taskTokens[taskId] == token) {
            taskTokens.remove(taskId)
        }
    }

    private fun abortTask(taskId: String) {
        taskTokens.remove(taskId)
        val running = runningTasks.remove(taskId) ?: return
        running.thinkingBuffer.clear()
        running.textBuffer.clear()
        running.job.cancel()
    }

    private fun updateTask(
        taskId: String,
        transform: (ReaderTranslationTask) -> ReaderTranslationTask,
    ) {
        var changed = false
        val nextTasks = state.tasks.map { task ->
            if (task.id == taskId) {
                changed = true
                transform(task)
            } else {
                task
            }
        }
        if (changed) {
            publish(state.copy(tasks = nextTasks))
        }
    }

    private fun appendFlight(
        base: ReaderTranslationUiState,
        taskId: String,
        origin: ReaderTranslationOriginPoint?,
    ): ReaderTranslationUiState = base.copy(
        flights = base.flights + ReaderTranslationFlight(
            id = "flight-${++nextTokenSequence}",
            taskId = taskId,
            origin = origin,
        ),
    )

    private fun resolveModel(requestedModel: String?): String =
        requestedModel
            ?: translationSettings()
                ?.takeIf { it.isLlmProvider }
                ?.defaultModel
                .orEmpty()

    private fun publish(next: ReaderTranslationUiState) {
        state = next
        onStateChange(next)
    }
}
