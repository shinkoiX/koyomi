package app.koyomi.feature.reader.manga

import android.graphics.BitmapFactory
import android.text.format.Formatter
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaPageLoadProgress
import app.koyomi.shared.reader.MangaSpread
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

@Composable
internal fun MangaSpreadArtwork(
    spread: MangaSpread,
    pageImages: Map<Int, ByteArray>,
    pageProgress: Map<Int, MangaPageLoadProgress>,
    loadingPageIndexes: Set<Int>,
    pageErrors: Map<Int, String>,
    onRetryPage: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        spread.pages.forEach { page ->
            MangaPageArtwork(
                page = page,
                imageBytes = pageImages[page.index],
                progress = pageProgress[page.index],
                isLoading = page.index in loadingPageIndexes,
                error = pageErrors[page.index],
                onRetry = { onRetryPage(page.index) },
                modifier = if (spread.pages.size == 1) {
                    Modifier
                        .fillMaxHeight()
                        .aspectRatio(page.aspectRatio)
                } else {
                    Modifier
                        .weight(1f)
                        .fillMaxHeight()
                },
            )
        }
    }
}

@Composable
private fun MangaPageArtwork(
    page: MangaPage,
    imageBytes: ByteArray?,
    progress: MangaPageLoadProgress?,
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (imageBytes == null) {
        MangaPageTransferState(
            page = page,
            isLoading = isLoading,
            progress = progress,
            error = error,
            onRetry = onRetry,
            modifier = modifier,
        )
        return
    }

    val decodedImage by rememberDecodedMangaPage(imageBytes)
    when (val image = decodedImage) {
        DecodedMangaPage.Loading -> MangaPageTransferState(
            page = page,
            isLoading = true,
            progress = progress,
            error = null,
            onRetry = onRetry,
            modifier = modifier,
        )
        DecodedMangaPage.Error -> MangaPageTransferState(
            page = page,
            isLoading = false,
            progress = null,
            error = stringResource(R.string.reader_manga_page_decode_failed),
            onRetry = onRetry,
            modifier = modifier,
        )
        is DecodedMangaPage.Ready -> Image(
            bitmap = image.bitmap,
            contentDescription = page.label,
            modifier = modifier,
            contentScale = ContentScale.Fit,
        )
    }
}

@Composable
private fun MangaPageTransferState(
    page: MangaPage,
    isLoading: Boolean,
    progress: MangaPageLoadProgress?,
    error: String?,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hasError = error != null && !isLoading
    var showLoadingIndicator by remember(page.index, hasError) { mutableStateOf(hasError) }
    LaunchedEffect(page.index, hasError) {
        if (hasError) {
            showLoadingIndicator = true
        } else {
            showLoadingIndicator = false
            delay(MangaPageLoadingIndicatorDelayMs)
            showLoadingIndicator = true
        }
    }
    if (!hasError && !showLoadingIndicator) {
        Box(modifier = modifier.background(KoyomiColors.SurfaceMuted))
        return
    }
    val progressRatio = progress
        ?.totalBytes
        ?.takeIf { it > 0 }
        ?.let { (progress.receivedBytes.toFloat() / it).coerceIn(0f, 1f) }
    val animatedProgress by animateFloatAsState(
        targetValue = progressRatio ?: 0f,
        animationSpec = tween(150),
        label = "Manga page download progress",
    )
    Box(
        modifier = modifier.background(KoyomiColors.SurfaceMuted),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 280.dp)
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (isLoading || error == null) {
                if (progressRatio == null) {
                    CircularProgressIndicator()
                } else {
                    LinearProgressIndicator(
                        progress = { animatedProgress },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                Text(
                    text = stringResource(R.string.reader_manga_page_loading, page.index + 1),
                    color = KoyomiColors.FgSecondary,
                    style = MaterialTheme.typography.bodyMedium,
                )
                progress?.takeIf { it.receivedBytes > 0 }?.let { transfer ->
                    val received = Formatter.formatShortFileSize(
                        context,
                        transfer.receivedBytes,
                    )
                    val speed = Formatter.formatShortFileSize(
                        context,
                        transfer.bytesPerSecond,
                    )
                    Text(
                        text = transfer.totalBytes?.takeIf { it > 0 }?.let { total ->
                            stringResource(
                                R.string.reader_manga_page_loading_progress,
                                ((transfer.receivedBytes * 100) / total)
                                    .coerceIn(0, 100),
                                received,
                                Formatter.formatShortFileSize(context, total),
                                speed,
                            )
                        } ?: stringResource(
                            R.string.reader_manga_page_loading_bytes,
                            received,
                            speed,
                        ),
                        color = KoyomiColors.FgTertiary,
                        style = MaterialTheme.typography.labelSmall,
                    )
                }
            } else {
                Text(
                    text = error,
                    color = KoyomiColors.Danger,
                    style = MaterialTheme.typography.bodyMedium,
                )
                Button(onClick = onRetry) {
                    Text(stringResource(R.string.reader_retry))
                }
            }
        }
    }
}

@Composable
private fun rememberDecodedMangaPage(imageBytes: ByteArray) = produceState<DecodedMangaPage>(
    initialValue = DecodedMangaPage.Loading,
    key1 = imageBytes,
) {
    value = withContext(Dispatchers.Default) {
        BitmapFactory.decodeByteArray(imageBytes, 0, imageBytes.size)
            ?.asImageBitmap()
            ?.let(DecodedMangaPage::Ready)
            ?: DecodedMangaPage.Error
    }
}

private const val MangaPageLoadingIndicatorDelayMs = 150L

private sealed interface DecodedMangaPage {
    data object Loading : DecodedMangaPage
    data object Error : DecodedMangaPage
    data class Ready(val bitmap: ImageBitmap) : DecodedMangaPage
}
