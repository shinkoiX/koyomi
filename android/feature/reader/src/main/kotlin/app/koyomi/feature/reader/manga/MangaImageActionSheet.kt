package app.koyomi.feature.reader.manga

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderAnimatedBottomSheet
import app.koyomi.feature.reader.ReaderIcons
import app.koyomi.feature.reader.ReaderSheetMotion
import app.koyomi.feature.reader.ReaderTranslationOriginPoint
import app.koyomi.feature.reader.isTranslationConfigured
import app.koyomi.feature.reader.launchChatGptIntent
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
    onTranslate: (Int, ReaderTranslationOriginPoint?) -> Unit,
    onDismiss: () -> Unit,
) {
    val context = LocalContext.current
    var translateButtonOrigin by remember { mutableStateOf<ReaderTranslationOriginPoint?>(null) }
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
                .padding(horizontal = 16.dp, vertical = 16.dp)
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
                        context.sendMangaImageToChatGpt(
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
                        onTranslate(pageIndex, translateButtonOrigin)
                        requestDismiss()
                    },
                    modifier = Modifier
                        .weight(1f)
                        .onGloballyPositioned { coords ->
                            val pos = coords.positionInWindow()
                            translateButtonOrigin = ReaderTranslationOriginPoint(
                                xPx = pos.x + coords.size.width / 2f,
                                yPx = pos.y + coords.size.height / 2f,
                            )
                        },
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
    val contentColor = if (enabled) KoyomiColors.FgSecondary else KoyomiColors.FgTertiary
    Column(
        modifier = modifier
            .heightIn(min = 56.dp)
            .background(
                color = KoyomiColors.SurfaceMuted,
                shape = RoundedCornerShape(16.dp),
            )
            .clickable(
                enabled = enabled,
                role = Role.Button,
                onClick = onClick,
            )
            .padding(horizontal = 4.dp, vertical = 8.dp)
            .alpha(if (enabled) 1f else 0.5f),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        CompositionLocalProvider(LocalContentColor provides contentColor) {
            icon()
            Spacer(Modifier.height(4.dp))
            Text(
                text = label,
                modifier = Modifier.fillMaxWidth(),
                color = contentColor,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Visible,
                softWrap = false,
                style = MaterialTheme.typography.labelSmall,
                textAlign = TextAlign.Center,
            )
        }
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

private fun Context.sendMangaImageToChatGpt(
    imageBytes: ByteArray,
    prompt: String,
) {
    val trimmedPrompt = prompt.trim()
    if (trimmedPrompt.isNotEmpty()) {
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        clipboard.setPrimaryClip(
            ClipData.newPlainText("ChatGPT prompt", trimmedPrompt),
        )
    }
    val uri = writeReaderImage(imageBytes)
    val shareIntent = Intent(Intent.ACTION_SEND)
        .setType("image/*")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .putExtra(Intent.EXTRA_TEXT, trimmedPrompt)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    launchChatGptIntent(shareIntent)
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
