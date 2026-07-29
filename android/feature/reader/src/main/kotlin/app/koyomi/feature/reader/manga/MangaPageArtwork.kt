package app.koyomi.feature.reader.manga

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.feature.reader.R
import app.koyomi.shared.reader.MangaPage
import app.koyomi.shared.reader.MangaSpread
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
internal fun MangaSpreadArtwork(
    spread: MangaSpread,
    pageImages: Map<Int, ByteArray>,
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
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (imageBytes == null) {
        MangaPageTransferState(
            page = page,
            isLoading = isLoading,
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
            error = null,
            onRetry = onRetry,
            modifier = modifier,
        )
        DecodedMangaPage.Error -> MangaPageTransferState(
            page = page,
            isLoading = false,
            error = stringResource(R.string.reader_manga_page_decode_failed),
            onRetry = onRetry,
            modifier = modifier,
        )
        is DecodedMangaPage.Ready -> Image(
            bitmap = image.bitmap,
            contentDescription = stringResource(
                R.string.reader_manga_page_content_description,
                page.index + 1,
            ),
            modifier = modifier,
            contentScale = ContentScale.Fit,
        )
    }
}

@Composable
private fun MangaPageTransferState(
    page: MangaPage,
    isLoading: Boolean,
    error: String?,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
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
                CircularProgressIndicator()
                Text(
                    text = stringResource(R.string.reader_manga_page_loading, page.index + 1),
                    color = KoyomiColors.FgSecondary,
                    style = MaterialTheme.typography.bodyMedium,
                )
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

private sealed interface DecodedMangaPage {
    data object Loading : DecodedMangaPage
    data object Error : DecodedMangaPage
    data class Ready(val bitmap: ImageBitmap) : DecodedMangaPage
}
