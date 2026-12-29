package app.koyomi.feature.reader.manga

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.feature.reader.R
import app.koyomi.feature.reader.ReaderIcons

@Composable
internal fun ReaderZoomControl(
    visible: Boolean,
    scale: Float,
    raised: Boolean,
    onReset: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AnimatedVisibility(
        visible = visible,
        modifier = modifier
            .navigationBarsPadding()
            .padding(bottom = if (raised) 96.dp else 24.dp),
        enter = fadeIn(),
        exit = fadeOut(),
    ) {
        Surface(
            color = KoyomiColors.Surface.copy(alpha = 0.95f),
            shape = RoundedCornerShape(KoyomiRadii.Pill),
            shadowElevation = 8.dp,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 14.dp),
            ) {
                Text(
                    text = "${(scale * 100).toInt()}%",
                    color = KoyomiColors.FgSecondary,
                )
                IconButton(onClick = onReset) {
                    Icon(
                        ReaderIcons.RotateCounterClockwise,
                        contentDescription = stringResource(R.string.reader_reset_zoom),
                        tint = KoyomiColors.FgSecondary,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }
    }
}
