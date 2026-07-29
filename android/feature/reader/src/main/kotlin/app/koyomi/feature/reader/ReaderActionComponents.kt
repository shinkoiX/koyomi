package app.koyomi.feature.reader

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.IosShare
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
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
import java.net.URLEncoder
import java.nio.charset.StandardCharsets

@Composable
fun ReaderSelectionActionMenu(
    selection: EpubSelection,
    settings: ReaderSelectionMenuSettings,
    translationSettings: TranslationSettingsStatus?,
    onTranslate: (String) -> Unit,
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
                                context.openChatGpt(settings.chatGptPrompt, selection.text)
                            ReaderSelectionActionId.Share ->
                                context.shareText(selection.text)
                            ReaderSelectionActionId.Translate ->
                                onTranslate(selection.text)
                        }
                    },
                    modifier = Modifier.weight(1f),
                ) {
                    Icon(
                        imageVector = when (action.id) {
                            ReaderSelectionActionId.Copy -> Icons.Outlined.ContentCopy
                            ReaderSelectionActionId.Search -> Icons.Outlined.Search
                            ReaderSelectionActionId.ChatGpt -> Icons.Outlined.AutoAwesome
                            ReaderSelectionActionId.Share -> Icons.Outlined.IosShare
                            ReaderSelectionActionId.Translate -> Icons.Outlined.Language
                        },
                        contentDescription = null,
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
    error: String?,
    isStreaming: Boolean,
    settings: TranslationSettingsStatus?,
    selectedModel: String,
    onModelChange: (String) -> Unit,
    onClose: () -> Unit,
) {
    var modelMenuOpen by remember { mutableStateOf(false) }
    val modelOptions = settings
        ?.takeIf { it.provider == "openai" }
        ?.models
        .orEmpty()
    AlertDialog(
        onDismissRequest = onClose,
        title = {
            Row(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(stringResource(R.string.reader_translation))
                    Text(
                        text = if (isStreaming) {
                            stringResource(R.string.reader_translating)
                        } else {
                            stringResource(R.string.reader_translation_complete)
                        },
                        color = KoyomiColors.FgTertiary,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
                if (modelOptions.isNotEmpty()) {
                    Box {
                        IconButton(onClick = { modelMenuOpen = true }) {
                            Icon(
                                Icons.Outlined.AutoAwesome,
                                contentDescription = stringResource(
                                    R.string.reader_translation_model,
                                ),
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
                IconButton(onClick = onClose) {
                    Icon(
                        Icons.Outlined.Close,
                        contentDescription = stringResource(R.string.reader_close),
                    )
                }
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
            ) {
                if (text.isNotEmpty()) {
                    Text(text, color = KoyomiColors.FgPrimary)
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
        confirmButton = {
            val context = LocalContext.current
            TextButton(
                onClick = { context.copyText(text) },
                enabled = text.isNotEmpty(),
            ) {
                Text(stringResource(R.string.reader_copy))
            }
        },
    )
}

internal fun TranslationSettingsStatus?.isTranslationConfigured(): Boolean {
    if (this == null || !isAvailable || !apiKeyConfigured || baseUrl.isBlank()) return false
    return when (provider) {
        "openai" -> models.isNotEmpty()
        "deeplx" -> targetLang.isNotBlank()
        else -> false
    }
}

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

private fun Context.openChatGpt(prompt: String, selection: String) {
    val combined = prompt.trim()
        .takeIf(String::isNotEmpty)
        ?.let { "$it\n\n$selection" }
        ?: selection
    val encoded = URLEncoder.encode(combined, StandardCharsets.UTF_8.name())
    val webUri = Uri.parse("https://chatgpt.com/?prompt=$encoded")
    val appIntent = Intent(Intent.ACTION_VIEW, webUri).setPackage("com.openai.chatgpt")
    startActivity(
        if (appIntent.resolveActivity(packageManager) != null) {
            appIntent
        } else {
            Intent(Intent.ACTION_VIEW, webUri)
        },
    )
}
