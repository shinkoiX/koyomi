package app.koyomi.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp

@Composable
fun KoyomiCompletionBadge(
    isCompleted: Boolean = true,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val background = if (isCompleted) KoyomiColors.SuccessSoft else KoyomiColors.Surface.copy(alpha = 0.9f)
    val border = if (isCompleted) KoyomiColors.SuccessBorder else KoyomiColors.BorderSubtle
    val foreground = if (isCompleted) KoyomiColors.Success else KoyomiColors.FgTertiary
    val interactionModifier = if (onClick == null) {
        Modifier
    } else {
        Modifier.clickable(
            onClickLabel = stringResource(
                if (isCompleted) {
                    R.string.koyomi_mark_as_not_completed
                } else {
                    R.string.koyomi_mark_as_completed
                },
            ),
            role = Role.Button,
            onClick = onClick,
        )
    }

    Box(
        modifier = modifier
            .size(28.dp)
            .background(background, CircleShape)
            .border(1.dp, border, CircleShape)
            .then(interactionModifier),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = Icons.Rounded.Check,
            contentDescription = if (onClick == null) {
                stringResource(R.string.koyomi_completed)
            } else {
                null
            },
            modifier = Modifier.size(16.dp),
            tint = foreground,
        )
    }
}
