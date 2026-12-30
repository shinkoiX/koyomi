package app.koyomi.feature.reader

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.shared.reader.TranslationSettingsStatus
import kotlinx.coroutines.delay

@Composable
fun ReaderTranslationDialog(
    task: ReaderTranslationTask,
    settings: TranslationSettingsStatus?,
    onModelChange: (String) -> Unit,
    onRetry: () -> Unit,
    onCancel: () -> Unit,
    onClose: () -> Unit,
) {
    val isStreaming = task.status == ReaderTranslationTaskStatus.Streaming
    val runKey = "${task.id}:${task.startedAtMillis ?: 0L}"
    var modelMenuOpen by remember { mutableStateOf(false) }
    var thinkingExpanded by remember(runKey) { mutableStateOf(task.text.isEmpty()) }
    var autoCollapsedForText by remember(runKey) { mutableStateOf(task.text.isNotEmpty()) }
    var copied by remember(task.id) { mutableStateOf(false) }
    var nowMillis by remember(runKey) { mutableLongStateOf(System.currentTimeMillis()) }
    val context = LocalContext.current
    val translationScrollState = rememberReaderTranslationAutoScrollState(
        text = "${task.thinkingText}\n${task.text}",
        isStreaming = isStreaming,
    )

    LaunchedEffect(isStreaming, task.startedAtMillis) {
        if (!isStreaming || task.startedAtMillis == null) return@LaunchedEffect
        while (true) {
            nowMillis = System.currentTimeMillis()
            delay(100L)
        }
    }
    LaunchedEffect(task.text.isNotEmpty(), runKey) {
        if (task.text.isNotEmpty() && !autoCollapsedForText) {
            autoCollapsedForText = true
            thinkingExpanded = false
        }
    }
    LaunchedEffect(copied) {
        if (!copied) return@LaunchedEffect
        delay(1_500L)
        copied = false
    }

    val elapsedMillis = getReaderTranslationLiveElapsedMillis(task, nowMillis)
    val statusText = when (task.status) {
        ReaderTranslationTaskStatus.Streaming -> {
            val label = if (task.thinkingText.isNotEmpty() && task.text.isEmpty()) {
                stringResource(R.string.reader_thinking_in_progress)
            } else {
                stringResource(R.string.reader_translating)
            }
            elapsedMillis?.let { "$label · ${formatReaderTranslationElapsed(it)}" } ?: label
        }
        ReaderTranslationTaskStatus.Ready -> {
            val readyLabel = stringResource(R.string.reader_translation_ready)
            elapsedMillis?.let { "$readyLabel · ${formatReaderTranslationElapsed(it)}" } ?: readyLabel
        }
        ReaderTranslationTaskStatus.Error -> stringResource(R.string.reader_translation_failed)
    }

    val modelOptions = settings
        ?.takeIf { it.isLlmProvider }
        ?.models
        .orEmpty()
    val backdropInteractionSource = remember { MutableInteractionSource() }
    val cardInteractionSource = remember { MutableInteractionSource() }

    Dialog(
        onDismissRequest = onClose,
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .background(KoyomiColors.Overlay.copy(alpha = 0.36f))
                .clickable(
                    interactionSource = backdropInteractionSource,
                    indication = null,
                    onClick = onClose,
                )
                .padding(horizontal = 16.dp, vertical = 24.dp),
            contentAlignment = Alignment.Center,
        ) {
            val maxDialogHeight = (maxHeight * 0.78f).coerceAtLeast(260.dp)
            Surface(
                modifier = Modifier
                    .widthIn(max = 560.dp)
                    .fillMaxWidth()
                    .heightIn(max = maxDialogHeight)
                    .clickable(
                        interactionSource = cardInteractionSource,
                        indication = null,
                        onClick = {},
                    ),
                shape = RoundedCornerShape(20.dp),
                color = KoyomiColors.Surface,
                contentColor = KoyomiColors.FgPrimary,
                shadowElevation = 10.dp,
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    TranslationDialogHeader(
                        statusText = statusText,
                        modelOptions = modelOptions,
                        selectedModel = task.selectedModel,
                        modelMenuOpen = modelMenuOpen,
                        onModelMenuOpenChange = { modelMenuOpen = it },
                        onModelChange = onModelChange,
                        showRetry = task.status == ReaderTranslationTaskStatus.Error,
                        onRetry = onRetry,
                        canCopy = task.text.isNotEmpty(),
                        copied = copied,
                        onCopy = {
                            if (task.text.isNotEmpty()) {
                                context.copyReaderText(task.text)
                                copied = true
                            }
                        },
                        onClose = onClose,
                    )
                    HorizontalDivider(color = KoyomiColors.BorderSubtle)
                    Box(
                        modifier = Modifier
                            .weight(1f, fill = false)
                            .fillMaxWidth(),
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 180.dp)
                                .readerTranslationAutoScroll(translationScrollState)
                                .padding(
                                    start = 20.dp,
                                    end = 20.dp,
                                    top = 16.dp,
                                    bottom = if (isStreaming) 68.dp else 20.dp,
                                ),
                        ) {
                            if (task.thinkingText.isNotEmpty()) {
                                TranslationThinkingSection(
                                    thinkingText = task.thinkingText,
                                    expanded = thinkingExpanded,
                                    isStreaming = isStreaming && task.text.isEmpty(),
                                    onToggle = { thinkingExpanded = !thinkingExpanded },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(bottom = if (task.text.isNotEmpty()) 14.dp else 0.dp),
                                )
                            }
                            if (task.text.isNotEmpty()) {
                                ReaderTranslationMarkdown(
                                    text = task.text,
                                    isStreaming = isStreaming,
                                )
                            }
                            if (isStreaming && task.text.isEmpty() && task.thinkingText.isEmpty()) {
                                TranslationLoadingSkeleton()
                            }
                            task.error?.let { errorMessage ->
                                TranslationErrorBanner(
                                    message = errorMessage,
                                    onRetry = onRetry,
                                    modifier = Modifier.padding(top = 12.dp),
                                )
                            }
                        }

                        if (isStreaming) {
                            FloatingCancelPill(
                                onCancel = onCancel,
                                modifier = Modifier
                                    .align(Alignment.BottomCenter)
                                    .padding(bottom = 14.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}
