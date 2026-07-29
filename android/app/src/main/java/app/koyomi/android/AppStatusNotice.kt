package app.koyomi.android

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiDurations
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.koyomiShadow

@Composable
internal fun AppStatusNotice(
    notice: AppNoticeUiState?,
    onRetry: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AnimatedVisibility(
        visible = notice != null,
        modifier = modifier,
        enter = fadeIn(androidx.compose.animation.core.tween(KoyomiDurations.Page.toInt())),
        exit = fadeOut(androidx.compose.animation.core.tween(KoyomiDurations.Page.toInt())),
    ) {
        val visibleNotice = notice ?: return@AnimatedVisibility
        Surface(
            modifier = Modifier
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp)
                .widthIn(max = 560.dp)
                .fillMaxWidth()
                .koyomiShadow(8.dp, RoundedCornerShape(KoyomiRadii.Panel))
                .border(
                    width = 1.dp,
                    color = KoyomiColors.BorderStrong,
                    shape = RoundedCornerShape(KoyomiRadii.Panel),
                )
                .semantics { liveRegion = LiveRegionMode.Polite },
            color = KoyomiColors.SurfaceMuted.copy(alpha = 0.98f),
            shape = RoundedCornerShape(KoyomiRadii.Panel),
        ) {
            Row(
                modifier = Modifier.padding(start = 16.dp, end = 4.dp, top = 6.dp, bottom = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Info,
                    contentDescription = null,
                    modifier = Modifier.size(KoyomiSizes.IconSmall),
                    tint = KoyomiColors.FgSecondary,
                )
                Text(
                    text = visibleNotice.message,
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 12.dp),
                    color = KoyomiColors.FgPrimary,
                    style = androidx.compose.material3.MaterialTheme.typography.bodyMedium,
                )
                if (visibleNotice.canRetry) {
                    TextButton(onClick = onRetry) {
                        Text(stringResource(R.string.koyomi_retry))
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = stringResource(R.string.koyomi_dismiss_message),
                        tint = KoyomiColors.FgSecondary,
                    )
                }
            }
        }
    }
}
