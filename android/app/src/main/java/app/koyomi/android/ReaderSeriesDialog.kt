package app.koyomi.android

import android.net.ConnectivityManager
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import app.koyomi.core.designsystem.KoyomiReadingDialog
import app.koyomi.core.designsystem.volumeLabel
import app.koyomi.feature.catalog.CatalogBookType
import app.koyomi.shared.reader.ReaderPosition

internal data class ReaderSeriesBoundaryActions(
    val onBookStart: ((ReaderPosition) -> Unit)? = null,
    val onBookEnd: ((ReaderPosition) -> Unit)? = null,
)

@Composable
internal fun readerSeriesBoundaryActions(
    state: AppUiState,
    navigation: ReaderSeriesNavigation,
): ReaderSeriesBoundaryActions = ReaderSeriesBoundaryActions(
    onBookStart = readerSeriesBoundaryAction(state, navigation, ReaderSeriesDirection.Previous),
    onBookEnd = readerSeriesBoundaryAction(state, navigation, ReaderSeriesDirection.Next),
)

@Composable
private fun readerSeriesBoundaryAction(
    state: AppUiState,
    navigation: ReaderSeriesNavigation,
    direction: ReaderSeriesDirection,
): ((ReaderPosition) -> Unit)? {
    val reader = state.reader
    val request = reader.request ?: return null
    val epub = reader.epubReader
    val manga = reader.mangaReader
    val revision = epub?.contentRevision ?: manga?.contentRevision ?: return null
    val id = epub?.selectedChapterId ?: manga?.selectedVolumeId ?: return null
    val boundaryId = if (direction == ReaderSeriesDirection.Previous) {
        epub?.chapters?.firstOrNull()?.id ?: manga?.volumes?.firstOrNull()?.id
    } else {
        epub?.chapters?.lastOrNull()?.id ?: manga?.volumes?.lastOrNull()?.id
    }
    if (id != boundaryId || reader.isLoading || reader.error != null) return null
    val policy = reader.cacheSettings
    val preload = when (request.bookType) {
        CatalogBookType.Epub -> policy.preloadAheadChapterCount != 0 && policy.textCacheLimitMb != 0
        CatalogBookType.Manga -> policy.mangaPreloadAheadPageCount != 0
    }
    val width = LocalConfiguration.current.screenWidthDp.toFloat()
    return key(direction, request, revision, id, state.connection.serverAddress, state.connection.username, preload, width) {
        val scope = rememberCoroutineScope()
        val context = LocalContext.current
        val controller = remember {
            val network = context.getSystemService(ConnectivityManager::class.java)
            navigation.controller(
                scope = scope,
                direction = direction,
                request = request,
                revision = revision,
                allowPreload = preload && network?.isActiveNetworkMetered == false,
                viewportWidth = width,
            )
        }
        LaunchedEffect(controller) { controller.discover() }
        ReaderSeriesDialog(controller)
        if (controller.available) controller::ask else null
    }
}

@Composable
private fun ReaderSeriesDialog(controller: ReaderSeriesController) {
    val book = controller.prompt ?: return
    val isPrevious = controller.direction == ReaderSeriesDirection.Previous
    val number = book.volume?.number
    val percent = book.bookProgressPercent
    val subtitle = book.resumeChapterTitle ?: book.volume?.subtitle?.takeIf { number != null }
    val detail = listOfNotNull(number?.let { volumeLabel(it) }, subtitle).joinToString(" · ")
    val error = controller.error
    val action = when {
        error != null -> R.string.koyomi_retry
        isPrevious -> R.string.koyomi_previous_action
        book.progress != null -> R.string.koyomi_next_resume
        else -> R.string.koyomi_next_start
    }
    val unavailableError = if (isPrevious) R.string.koyomi_previous_changed else R.string.koyomi_next_changed
    KoyomiReadingDialog(
        question = stringResource(if (isPrevious) R.string.koyomi_previous_book else R.string.koyomi_next_book),
        title = book.volume?.title ?: book.title,
        detail = detail,
        percent = percent,
        pending = controller.pending,
        error = error?.let { stringResource(it) },
        confirmLabel = if (error == unavailableError) null else stringResource(action),
        onDismiss = controller::dismiss,
        onConfirm = controller::confirm,
    )
}
