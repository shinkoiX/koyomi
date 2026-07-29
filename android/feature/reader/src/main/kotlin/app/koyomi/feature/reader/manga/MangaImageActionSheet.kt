package app.koyomi.feature.reader.manga

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderAnimatedBottomSheet
import app.koyomi.feature.reader.ReaderIcons
import app.koyomi.feature.reader.ReaderSheetMotion
import app.koyomi.feature.reader.isTranslationConfigured
import app.koyomi.shared.reader.ReaderSelectionActionId
import app.koyomi.shared.reader.ReaderSelectionMenuSettings
import app.koyomi.shared.reader.TranslationSettingsStatus
import java.io.File

@Composable
internal fun MangaImageActionSheet(
    pageIndex: Int,
    imageBytes: ByteArray?,
    menuSettings: ReaderSelectionMenuSettings,
    translationSettings: TranslationSettingsStatus?,
    onTranslate: (Int) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    val chatGptEnabled = menuSettings.actions.any {
        it.id == ReaderSelectionActionId.ChatGpt && it.enabled
    }
    val translateEnabled = menuSettings.actions.any {
        it.id == ReaderSelectionActionId.Translate && it.enabled
    } && translationSettings.isTranslationConfigured()

    ReaderAnimatedBottomSheet(
        onDismiss = onDismiss,
        motion = ReaderSheetMotion.ImageActions,
    ) { requestDismiss ->
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp)
                .navigationBarsPadding(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            MangaImageAction(
                label = stringResource(R.string.reader_copy),
                enabled = imageBytes != null,
                icon = {
                    Icon(
                        ReaderIcons.Copy,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp),
                    )
                },
                onClick = {
                    context.copyMangaImage(checkNotNull(imageBytes))
                    requestDismiss()
                },
                modifier = Modifier.weight(1f),
            )
            MangaImageAction(
                label = stringResource(R.string.reader_open_image),
                enabled = imageBytes != null,
                icon = {
                    Icon(
                        ReaderIcons.ExternalLink,
                        contentDescription = null,
                        modifier = Modifier.size(20.dp),
                    )
                },
                onClick = {
                    context.openMangaImage(checkNotNull(imageBytes))
                    requestDismiss()
                },
                modifier = Modifier.weight(1f),
            )
            if (chatGptEnabled) {
                MangaImageAction(
                    label = stringResource(R.string.reader_chatgpt),
                    enabled = imageBytes != null,
                    icon = {
                        Icon(
                            ReaderIcons.Bot,
                            contentDescription = null,
                            modifier = Modifier.size(20.dp),
                        )
                    },
                    onClick = {
                        context.shareMangaImageWithChatGpt(
                            imageBytes = checkNotNull(imageBytes),
                            prompt = menuSettings.chatGptPrompt,
                        )
                        requestDismiss()
                    },
                    modifier = Modifier.weight(1f),
                )
            }
            if (translateEnabled) {
                MangaImageAction(
                    label = stringResource(R.string.reader_translate),
                    enabled = imageBytes != null,
                    icon = {
                        Icon(
                            ReaderIcons.Languages,
                            contentDescription = null,
                            modifier = Modifier.size(20.dp),
                        )
                    },
                    onClick = {
                        onTranslate(pageIndex)
                        requestDismiss()
                    },
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun MangaImageAction(
    label: String,
    enabled: Boolean,
    icon: @Composable () -> Unit,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    TextButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier,
    ) {
        icon()
        Text(
            text = label,
            modifier = Modifier.padding(start = 4.dp),
        )
    }
}

private fun Context.copyMangaImage(imageBytes: ByteArray) {
    val uri = writeReaderImage(imageBytes)
    val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(
        ClipData.newUri(contentResolver, "Koyomi manga page", uri),
    )
}

private fun Context.openMangaImage(imageBytes: ByteArray) {
    val uri = writeReaderImage(imageBytes)
    val intent = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, "image/*")
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    if (intent.resolveActivity(packageManager) != null) startActivity(intent)
}

private fun Context.shareMangaImageWithChatGpt(
    imageBytes: ByteArray,
    prompt: String,
) {
    val uri = writeReaderImage(imageBytes)
    val trimmedPrompt = prompt.trim()
    if (trimmedPrompt.isNotEmpty()) {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(ClipData.newPlainText("ChatGPT prompt", trimmedPrompt))
    }
    val shareIntent = Intent(Intent.ACTION_SEND)
        .setType("image/*")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .putExtra(Intent.EXTRA_TEXT, trimmedPrompt)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    val chatGptIntent = Intent(shareIntent).setPackage("com.openai.chatgpt")
    startActivity(
        if (chatGptIntent.resolveActivity(packageManager) != null) {
            chatGptIntent
        } else {
            Intent.createChooser(shareIntent, null)
        },
    )
}

private fun Context.writeReaderImage(imageBytes: ByteArray) =
    File(cacheDir, "reader-shares")
        .apply { mkdirs() }
        .resolve("manga-page.img")
        .apply { writeBytes(imageBytes) }
        .let {
            FileProvider.getUriForFile(
                this,
                "$packageName.files",
                it,
            )
        }
