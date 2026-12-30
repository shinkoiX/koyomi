package app.koyomi.feature.reader

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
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
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.shared.reader.EpubSelection
import app.koyomi.shared.reader.ReaderSelectionActionId
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.TranslationSettingsStatus

@Composable
fun ReaderSelectionActionMenu(
    selection: EpubSelection,
    settings: ReaderSelectionMenuSettings,
    translationSettings: TranslationSettingsStatus?,
    onTranslate: (String, ReaderTranslationOriginPoint?) -> Unit,
    onActionFinished: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    var translateButtonOrigin by remember { mutableStateOf<ReaderTranslationOriginPoint?>(null) }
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
                                context.copyReaderText(selection.text)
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
                                onTranslate(selection.text, translateButtonOrigin)
                        }
                        onActionFinished()
                    },
                    modifier = Modifier
                        .weight(1f)
                        .then(
                            if (action.id == ReaderSelectionActionId.Translate) {
                                Modifier.onGloballyPositioned { coords ->
                                    val pos = coords.positionInWindow()
                                    translateButtonOrigin = ReaderTranslationOriginPoint(
                                        xPx = pos.x + coords.size.width / 2f,
                                        yPx = pos.y + coords.size.height / 2f,
                                    )
                                }
                            } else {
                                Modifier
                            },
                        ),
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

internal fun Context.copyReaderText(text: String) {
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
