package app.koyomi.core.designsystem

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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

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
        Box(
            modifier = modifier
                .padding(12.dp)
                .size(28.dp)
                .background(
                    if (isSelected) KoyomiColors.FgPrimary else {
                        KoyomiColors.Surface.copy(alpha = 0.8f)
                    },
                    CircleShape,
                )
                .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        ) {
            Icon(
                imageVector = Icons.Outlined.Check,
                contentDescription = if (isSelected) "Selected" else "Not selected",
                modifier = Modifier.padding(6.dp),
                tint = if (isSelected) {
                    KoyomiColors.Surface
                } else {
                    KoyomiColors.Surface.copy(alpha = 0f)
                },
            )
        }
        return
    }

    var expanded by remember { mutableStateOf(false) }
    LaunchedEffect(openRequest) {
        if (openRequest > 0) expanded = true
    }
    Box(modifier = modifier.padding(12.dp)) {
        IconButton(
            onClick = { expanded = true },
            modifier = Modifier
                .size(KoyomiSizes.BookAction)
                .background(KoyomiColors.Surface.copy(alpha = 0.94f), CircleShape)
                .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        ) {
            Icon(
                imageVector = Icons.Outlined.MoreHoriz,
                contentDescription = "Actions for $title",
                modifier = Modifier.size(KoyomiSizes.IconSmall),
                tint = KoyomiColors.FgSecondary,
            )
        }
        DropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
        ) {
            if (onSelect != null) {
                BookActionMenuItem(
                    label = "Select",
                    icon = Icons.Outlined.CheckBox,
                    onClick = {
                        expanded = false
                        onSelect()
                    },
                )
            }
            BookActionMenuItem(
                label = "View Details",
                icon = Icons.AutoMirrored.Outlined.MenuBook,
                onClick = {
                    expanded = false
                    onOpen()
                },
            )
            BookActionMenuItem(
                label = if (isCompleted) "Mark as Not Completed" else "Mark as Completed",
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
                label = if (isFavorite) "Remove from Favorite" else "Add to Favorite",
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
