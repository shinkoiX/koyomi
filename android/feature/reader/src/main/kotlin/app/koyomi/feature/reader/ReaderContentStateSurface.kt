package app.koyomi.feature.reader

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii

@Composable
internal fun ReaderContentStateSurface(
    isLoading: Boolean,
    error: String?,
    backgroundColor: Color,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (!isLoading && error == null) return

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(backgroundColor)
            .pointerInput(isLoading, error) {
                awaitPointerEventScope {
                    while (true) {
                        awaitPointerEvent(PointerEventPass.Final)
                            .changes
                            .filterNot { it.isConsumed }
                            .forEach { it.consume() }
                    }
                }
            }
            .padding(horizontal = 24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier.widthIn(max = 448.dp),
            shape = RoundedCornerShape(KoyomiRadii.Panel),
            color = if (error == null) KoyomiColors.Surface else KoyomiColors.DangerSoft,
            border = BorderStroke(
                1.dp,
                if (error == null) KoyomiColors.BorderSubtle else KoyomiColors.DangerBorder,
            ),
            shadowElevation = 1.dp,
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 24.dp, vertical = 48.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                Text(
                    text = error ?: stringResource(R.string.reader_loading),
                    color = if (error == null) KoyomiColors.FgSecondary else KoyomiColors.Danger,
                    textAlign = TextAlign.Center,
                    style = MaterialTheme.typography.bodyMedium,
                )
                if (error != null) {
                    Button(onClick = onRetry) {
                        Text(stringResource(R.string.reader_retry))
                    }
                }
            }
        }
    }
}
