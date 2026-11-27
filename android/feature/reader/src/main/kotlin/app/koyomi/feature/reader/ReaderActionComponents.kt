package app.koyomi.feature.reader

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.shared.reader.EpubSelection
import app.koyomi.shared.reader.ReaderSelectionActionId
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.TranslationSettingsStatus
import java.util.Locale
import kotlinx.coroutines.delay

@Composable
fun ReaderSelectionActionMenu(
    selection: EpubSelection,
    settings: ReaderSelectionMenuSettings,
    translationSettings: TranslationSettingsStatus?,
    onTranslate: (String) -> Unit,
    onActionFinished: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val actions = settings.actions
        .asSequence()
        .filter { it.enabled }
        .filter {
            it.id != ReaderSelectionActionId.Translate ||
                translationSettings.isTranslationConfigured()
        }
        .take(4)
        .toList()
    if (actions.isEmpty()) return

    Surface(
        modifier = modifier.widthIn(max = 620.dp),
        color = KoyomiColors.Surface,
        shape = RoundedCornerShape(KoyomiRadii.Panel),
        shadowElevation = 10.dp,
    ) {
        Row(
            modifier = Modifier.padding(6.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            actions.forEach { action ->
                TextButton(
                    onClick = {
                        when (action.id) {
                            ReaderSelectionActionId.Copy ->
                                context.copyText(selection.text)
                            ReaderSelectionActionId.Search ->
                                context.searchText(selection.text)
                            ReaderSelectionActionId.ChatGpt ->
                                context.sendReaderTextToChatGpt(
                                    settings.chatGptPrompt,
                                    selection.text,
                                )
                            ReaderSelectionActionId.Share ->
                                context.shareText(selection.text)
                            ReaderSelectionActionId.Translate ->
                                onTranslate(selection.text)
                        }
                        onActionFinished()
                    },
                    modifier = Modifier.weight(1f),
                ) {
                    Icon(
                        imageVector = when (action.id) {
                            ReaderSelectionActionId.Copy -> ReaderIcons.Copy
                            ReaderSelectionActionId.Search -> ReaderIcons.Search
                            ReaderSelectionActionId.ChatGpt -> ReaderIcons.Bot
                            ReaderSelectionActionId.Share -> ReaderIcons.Share
                            ReaderSelectionActionId.Translate -> ReaderIcons.Languages
                        },
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                    Text(
                        text = action.id.localizedName(),
                        modifier = Modifier.padding(start = 4.dp),
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            }
        }
    }
}

@Composable
fun ReaderTranslationDialog(
    text: String,
    thinkingText: String = "",
    error: String?,
    isStreaming: Boolean,
    startedAtMillis: Long? = null,
    elapsedMillis: Long? = null,
    settings: TranslationSettingsStatus?,
    selectedModel: String,
    onModelChange: (String) -> Unit,
    onClose: () -> Unit,
) {
    var modelMenuOpen by remember { mutableStateOf(false) }
    var thinkingExpanded by remember(startedAtMillis) { mutableStateOf(true) }
    var autoCollapsedForText by remember(startedAtMillis) { mutableStateOf(false) }
    var liveElapsedMillis by remember(startedAtMillis) { mutableLongStateOf(0L) }
    val context = LocalContext.current
    val translationScrollState = rememberReaderTranslationAutoScrollState(
        text = "$thinkingText\n$text",
        isStreaming = isStreaming,
    )
    LaunchedEffect(isStreaming, startedAtMillis) {
        if (!isStreaming || startedAtMillis == null) return@LaunchedEffect
        while (true) {
            liveElapsedMillis = (System.currentTimeMillis() - startedAtMillis).coerceAtLeast(0L)
            delay(100L)
        }
    }
    LaunchedEffect(text.isNotEmpty(), startedAtMillis) {
        if (text.isNotEmpty() && !autoCollapsedForText) {
            autoCollapsedForText = true
            thinkingExpanded = false
        }
    }
    val statusText = when {
        isStreaming -> {
            val label = if (thinkingText.isNotEmpty() && text.isEmpty()) {
                stringResource(R.string.reader_thinking_in_progress)
            } else {
                stringResource(R.string.reader_translating)
            }
            if (startedAtMillis != null) {
                "$label · ${formatTranslationElapsed(liveElapsedMillis)}"
            } else {
                label
            }
        }
        error != null -> ""
        elapsedMillis != null -> formatTranslationElapsed(elapsedMillis)
        else -> stringResource(R.string.reader_translation_complete)
    }
    val modelOptions = settings
        ?.takeIf { it.isLlmProvider }
        ?.models
        .orEmpty()
    AlertDialog(
        onDismissRequest = onClose,
        title = {
            Row(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(stringResource(R.string.reader_translation))
                    if (statusText.isNotEmpty()) {
                        Text(
                            text = statusText,
                            color = KoyomiColors.FgTertiary,
                            style = MaterialTheme.typography.labelSmall,
                        )
                    }
                }
                if (modelOptions.isNotEmpty()) {
                    Box {
                        IconButton(onClick = { modelMenuOpen = true }) {
                            Icon(
                                ReaderIcons.Bot,
                                contentDescription = stringResource(
                                    R.string.reader_translation_model,
                                ),
                                modifier = Modifier.size(16.dp),
                            )
                        }
                        DropdownMenu(
                            expanded = modelMenuOpen,
                            onDismissRequest = { modelMenuOpen = false },
                        ) {
                            modelOptions.forEach { model ->
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            if (model == selectedModel) {
                                                "✓ $model"
                                            } else {
                                                model
                                            },
                                        )
                                    },
                                    onClick = {
                                        modelMenuOpen = false
                                        onModelChange(model)
                                    },
                                )
                            }
                        }
                    }
                }
                IconButton(
                    onClick = { context.copyText(text) },
                    enabled = text.isNotEmpty(),
                ) {
                    Icon(
                        ReaderIcons.Copy,
                        contentDescription = stringResource(R.string.reader_copy),
                        modifier = Modifier.size(16.dp),
                    )
                }
                IconButton(onClick = onClose) {
                    Icon(
                        ReaderIcons.Close,
                        contentDescription = stringResource(R.string.reader_close),
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .fillMaxHeight(0.72f)
                    .readerTranslationAutoScroll(translationScrollState),
            ) {
                if (thinkingText.isNotEmpty()) {
                    TranslationThinkingCard(
                        thinkingText = thinkingText,
                        expanded = thinkingExpanded,
                        isStreaming = isStreaming && text.isEmpty(),
                        onToggle = { thinkingExpanded = !thinkingExpanded },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = if (text.isNotEmpty()) 12.dp else 0.dp),
                    )
                }
                if (text.isNotEmpty()) {
                    ReaderTranslationMarkdown(
                        text = text,
                        isStreaming = isStreaming,
                    )
                }
                error?.let {
                    Text(
                        text = it,
                        modifier = Modifier.padding(top = 12.dp),
                        color = KoyomiColors.Danger,
                    )
                }
            }
        },
        confirmButton = {},
    )
}

@Composable
private fun TranslationThinkingCard(
    thinkingText: String,
    expanded: Boolean,
    isStreaming: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier,
        color = KoyomiColors.SurfaceMuted,
        shape = RoundedCornerShape(12.dp),
        border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onToggle)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(
                    imageVector = if (expanded) {
                        ReaderIcons.ChevronDown
                    } else {
                        ReaderIcons.ChevronRight
                    },
                    contentDescription = null,
                    tint = KoyomiColors.FgTertiary,
                    modifier = Modifier.size(14.dp),
                )
                Text(
                    text = stringResource(R.string.reader_thinking),
                    color = KoyomiColors.FgSecondary,
                    style = MaterialTheme.typography.labelMedium,
                )
            }
            AnimatedVisibility(visible = expanded) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    HorizontalDivider(color = KoyomiColors.BorderSubtle)
                    Box(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
                        ReaderTranslationMarkdown(
                            text = thinkingText,
                            isStreaming = isStreaming,
                        )
                    }
                }
            }
        }
    }
}

private fun formatTranslationElapsed(elapsedMillis: Long): String =
    String.format(Locale.US, "%.1fs", elapsedMillis.coerceAtLeast(0L) / 1000.0)

internal fun TranslationSettingsStatus?.isTranslationConfigured(): Boolean =
    this?.isConfigured == true

@Composable
private fun ReaderSelectionActionId.localizedName(): String = when (this) {
    ReaderSelectionActionId.Copy -> stringResource(R.string.reader_copy)
    ReaderSelectionActionId.Search -> stringResource(R.string.reader_search)
    ReaderSelectionActionId.ChatGpt -> stringResource(R.string.reader_chatgpt)
    ReaderSelectionActionId.Share -> stringResource(R.string.reader_share)
    ReaderSelectionActionId.Translate -> stringResource(R.string.reader_translate)
}

private fun Context.copyText(text: String) {
    val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText("Koyomi reader selection", text))
}

private fun Context.searchText(text: String) {
    val uri = Uri.Builder()
        .scheme("https")
        .authority("www.google.com")
        .path("search")
        .appendQueryParameter("q", text)
        .build()
    val intent = Intent(Intent.ACTION_VIEW, uri)
    if (intent.resolveActivity(packageManager) != null) startActivity(intent)
}

private fun Context.shareText(text: String) {
    val share = Intent(Intent.ACTION_SEND)
        .setType("text/plain")
        .putExtra(Intent.EXTRA_TEXT, text)
    startActivity(Intent.createChooser(share, null))
}
