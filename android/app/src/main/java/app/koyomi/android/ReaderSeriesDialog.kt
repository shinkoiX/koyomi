package app.koyomi.android

import android.net.ConnectivityManager
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.volumeLabel
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.reader.ReaderPosition

@Composable
internal fun readerSeriesEndAction(
    state: AppUiState,
    navigation: ReaderSeriesNavigation,
): ((ReaderPosition) -> Unit)? {
    val reader = state.reader
    val request = reader.request ?: return null
    val epub = reader.epubReader
    val manga = reader.mangaReader
    val revision = epub?.contentRevision ?: manga?.contentRevision ?: return null
    val id = epub?.selectedChapterId ?: manga?.selectedVolumeId ?: return null
    val lastId = epub?.chapters?.lastOrNull()?.id ?: manga?.volumes?.lastOrNull()?.id
    if (id != lastId || reader.isLoading || reader.error != null) return null
    val policy = reader.cacheSettings
    val preload = when (request.bookType) {
        CatalogBookType.Epub -> policy.preloadAheadChapterCount != 0 && policy.textCacheLimitMb != 0
        CatalogBookType.Manga -> policy.mangaPreloadAheadPageCount != 0
    }
    val width = LocalConfiguration.current.screenWidthDp.toFloat()
    return key(request, revision, id, state.connection.serverAddress, state.connection.username, preload, width) {
        val scope = rememberCoroutineScope()
        val context = LocalContext.current
        val controller = remember {
            val network = context.getSystemService(ConnectivityManager::class.java)
            navigation.controller(scope, request, revision, preload && network?.isActiveNetworkMetered == false, width)
        }
        LaunchedEffect(controller) { controller.discover() }
        ReaderSeriesDialog(controller)
        if (controller.available) controller::ask else null
    }
}

@Composable
private fun ReaderSeriesDialog(controller: ReaderSeriesController) {
    val book = controller.prompt ?: return
    val number = book.volume?.number
    val percent = book.bookProgressPercent
    val subtitle = book.resumeChapterTitle ?: book.volume?.subtitle?.takeIf { number != null }
    val detail = listOfNotNull(number?.let { volumeLabel(it) }, subtitle).joinToString(" · ")
    val error = controller.error
    val action = when {
        error != null -> R.string.koyomi_retry
        book.isCompleted -> R.string.koyomi_next_restart
        book.progress != null -> R.string.koyomi_next_resume
        else -> R.string.koyomi_next_start
    }
    AlertDialog(
        onDismissRequest = controller::dismiss,
        containerColor = KoyomiColors.Surface,
        shape = RoundedCornerShape(KoyomiRadii.Dialog),
        title = {
            Text(stringResource(R.string.koyomi_next_book), fontSize = 18.sp, fontWeight = FontWeight.Bold)
        },
        text = {
            Column {
                Text(
                    book.volume?.title ?: book.title, color = KoyomiColors.FgPrimary,
                    fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                if (detail.isNotEmpty() || percent != null) {
                    Spacer(Modifier.height(4.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (detail.isNotEmpty()) {
                            Text(
                                detail, modifier = Modifier.weight(1f),
                                color = KoyomiColors.FgSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis,
                            )
                        }
                        if (percent != null) {
                            Text(
                                stringResource(R.string.koyomi_book_progress_percent, percent),
                                color = KoyomiColors.FgSecondary, fontWeight = FontWeight.Medium, maxLines = 1,
                            )
                        }
                    }
                }
                if (error != null) {
                    Spacer(Modifier.height(12.dp))
                    Text(stringResource(error), color = KoyomiColors.Danger)
                }
            }
        },
        dismissButton = {
            TextButton(onClick = controller::dismiss, enabled = !controller.pending) {
                Text(stringResource(R.string.koyomi_stay_here), color = KoyomiColors.FgSecondary)
            }
        },
        confirmButton = {
            if (error != R.string.koyomi_next_changed) {
                Button(
                    onClick = controller::confirm,
                    enabled = !controller.pending,
                    colors = ButtonDefaults.buttonColors(containerColor = KoyomiColors.FgPrimary),
                ) { Text(stringResource(action), color = KoyomiColors.Surface) }
            }
        },
    )
}
