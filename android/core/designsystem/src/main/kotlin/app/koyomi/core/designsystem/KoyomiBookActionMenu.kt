package app.koyomi.core.designsystem

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.CheckBox
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.HeartBroken
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun KoyomiBookActionMenu(
    title: String,
    isCompleted: Boolean,
    isFavorite: Boolean,
    isCompletedPending: Boolean,
    isFavoritePending: Boolean,
    onOpen: () -> Unit,
    onToggleCompleted: () -> Unit,
    onToggleFavorite: () -> Unit,
    modifier: Modifier = Modifier,
    isSelected: Boolean = false,
    selectionMode: Boolean = false,
    onSelect: (() -> Unit)? = null,
    openRequest: Int = 0,
) {
    if (selectionMode) {
        val selectionColor by animateColorAsState(
            targetValue = if (isSelected) {
                KoyomiColors.FgPrimary
            } else {
                KoyomiColors.Surface.copy(alpha = 0.8f)
            },
            animationSpec = tween(200),
            label = "Book selection color",
        )
        val selectionScale by animateFloatAsState(
            targetValue = if (isSelected) 1f else 0.92f,
            animationSpec = tween(200),
            label = "Book selection scale",
        )
        val checkAlpha by animateFloatAsState(
            targetValue = if (isSelected) 1f else 0f,
            animationSpec = tween(200),
            label = "Book selection check",
        )
        Box(
            modifier = modifier
                .padding(12.dp)
                .size(28.dp)
                .scale(selectionScale)
                .background(selectionColor, CircleShape)
                .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        ) {
            Icon(
                imageVector = Icons.Outlined.Check,
                contentDescription = stringResource(
                    if (isSelected) R.string.koyomi_selected else R.string.koyomi_not_selected,
                ),
                modifier = Modifier.padding(6.dp),
                tint = KoyomiColors.Surface.copy(alpha = checkAlpha),
            )
        }
        return
    }

    var expanded by remember { mutableStateOf(false) }
    var menuMounted by remember { mutableStateOf(false) }
    val menuProgress by animateFloatAsState(
        targetValue = if (expanded) 1f else 0f,
        animationSpec = tween(120),
        label = "Book action menu",
    )
    LaunchedEffect(openRequest) {
        if (openRequest > 0) {
            menuMounted = true
            expanded = true
        }
    }
    LaunchedEffect(expanded, menuMounted) {
        if (!expanded && menuMounted) {
            delay(120)
            menuMounted = false
        }
    }
    Box(modifier = modifier.padding(12.dp)) {
        IconButton(
            onClick = {
                menuMounted = true
                expanded = true
            },
            modifier = Modifier
                .size(KoyomiSizes.BookAction)
                .background(KoyomiColors.Surface.copy(alpha = 0.94f), CircleShape)
                .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        ) {
            Icon(
                imageVector = Icons.Outlined.MoreHoriz,
                contentDescription = stringResource(R.string.koyomi_actions_for, title),
                modifier = Modifier.size(KoyomiSizes.IconSmall),
                tint = KoyomiColors.FgSecondary,
            )
        }
        DropdownMenu(
            expanded = menuMounted,
            onDismissRequest = { expanded = false },
            modifier = Modifier.graphicsLayer {
                alpha = menuProgress
                scaleX = 0.96f + menuProgress * 0.04f
                scaleY = 0.96f + menuProgress * 0.04f
                translationY = 4.dp.toPx() * (1f - menuProgress)
            },
        ) {
            if (onSelect != null) {
                BookActionMenuItem(
                    label = stringResource(R.string.koyomi_select),
                    icon = Icons.Outlined.CheckBox,
                    onClick = {
                        expanded = false
                        onSelect()
                    },
                )
            }
            BookActionMenuItem(
                label = stringResource(R.string.koyomi_view_details),
                icon = Icons.AutoMirrored.Outlined.MenuBook,
                onClick = {
                    expanded = false
                    onOpen()
                },
            )
            BookActionMenuItem(
                label = stringResource(
                    if (isCompleted) {
                        R.string.koyomi_mark_as_not_completed
                    } else {
                        R.string.koyomi_mark_as_completed
                    },
                ),
                icon = if (isCompleted) {
                    Icons.Outlined.RadioButtonUnchecked
                } else {
                    Icons.Outlined.Check
                },
                enabled = !isCompletedPending,
                onClick = {
                    expanded = false
                    onToggleCompleted()
                },
            )
            BookActionMenuItem(
                label = stringResource(
                    if (isFavorite) {
                        R.string.koyomi_remove_from_favorite
                    } else {
                        R.string.koyomi_add_to_favorite
                    },
                ),
                icon = if (isFavorite) {
                    Icons.Outlined.HeartBroken
                } else {
                    Icons.Outlined.FavoriteBorder
                },
                enabled = !isFavoritePending,
                onClick = {
                    expanded = false
                    onToggleFavorite()
                },
            )
        }
    }
}

@Composable
private fun BookActionMenuItem(
    label: String,
    icon: ImageVector,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    DropdownMenuItem(
        text = {
            Text(
                text = label,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
            )
        },
        onClick = onClick,
        enabled = enabled,
        leadingIcon = {
            Icon(
                imageVector = icon,
                contentDescription = null,
                modifier = Modifier.size(KoyomiSizes.IconSmall),
            )
        },
    )
}
