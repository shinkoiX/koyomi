package app.koyomi.feature.catalog

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckBox
import androidx.compose.material.icons.outlined.CheckBoxOutlineBlank
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.HeartBroken
import androidx.compose.material.icons.outlined.MoreHoriz
import androidx.compose.material.icons.outlined.RadioButtonUnchecked
import androidx.compose.material.icons.outlined.TaskAlt
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.koyomiShadow

@Composable
internal fun CatalogSelectionBar(
    books: List<CatalogBook>,
    allBookIds: List<String>,
    isPending: Boolean,
    onClear: () -> Unit,
    onSetCompleted: (Boolean) -> Unit,
    onSetFavorite: (Boolean) -> Unit,
    onToggleCurrentPage: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val allFavorite = books.all(CatalogBook::isFavorite)
    val allCompleted = books.all(CatalogBook::isCompleted)
    var moreExpanded by remember { mutableStateOf(false) }

    Row(
        modifier = modifier
            .widthIn(max = 448.dp)
            .fillMaxWidth()
            .height(64.dp)
            .koyomiShadow(12.dp, CircleShape)
            .background(KoyomiColors.SurfaceMuted.copy(alpha = 0.98f), CircleShape)
            .border(1.5.dp, KoyomiColors.BorderStrong, CircleShape)
            .padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SelectionAction(
            icon = Icons.Outlined.Close,
            label = stringResource(R.string.catalog_clear_selection),
            enabled = !isPending,
            onClick = onClear,
        )
        Text(
            text = pluralStringResource(
                R.plurals.catalog_selected_count,
                books.size,
                books.size,
            ),
            modifier = Modifier
                .weight(1f)
                .padding(horizontal = 8.dp),
            color = KoyomiColors.FgPrimary,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
        )
        SelectionAction(
            icon = if (allFavorite) Icons.Outlined.HeartBroken else Icons.Outlined.FavoriteBorder,
            label = if (allFavorite) {
                stringResource(R.string.catalog_remove_selected_favorites)
            } else {
                stringResource(R.string.catalog_add_selected_favorites)
            },
            enabled = !isPending,
            onClick = { onSetFavorite(!allFavorite) },
        )
        SelectionAction(
            icon = if (allCompleted) {
                Icons.Outlined.RadioButtonUnchecked
            } else {
                Icons.Outlined.TaskAlt
            },
            label = if (allCompleted) {
                stringResource(R.string.catalog_mark_selected_not_completed)
            } else {
                stringResource(R.string.catalog_mark_selected_completed)
            },
            enabled = !isPending,
            onClick = { onSetCompleted(!allCompleted) },
        )
        Box {
            SelectionAction(
                icon = Icons.Outlined.MoreHoriz,
                label = stringResource(R.string.catalog_more_selection_actions),
                enabled = !isPending,
                onClick = { moreExpanded = true },
            )
            DropdownMenu(
                expanded = moreExpanded,
                onDismissRequest = { moreExpanded = false },
            ) {
                DropdownMenuItem(
                    text = {
                        Text(
                            if (books.size == allBookIds.size) {
                                stringResource(R.string.catalog_deselect_all)
                            } else {
                                stringResource(R.string.catalog_select_current_page)
                            },
                        )
                    },
                    leadingIcon = {
                        Icon(
                            imageVector = if (books.size == allBookIds.size) {
                                Icons.Outlined.CheckBoxOutlineBlank
                            } else {
                                Icons.Outlined.CheckBox
                            },
                            contentDescription = null,
                            modifier = Modifier.size(KoyomiSizes.IconSmall),
                        )
                    },
                    onClick = {
                        moreExpanded = false
                        onToggleCurrentPage()
                    },
                )
            }
        }
    }
}

@Composable
private fun SelectionAction(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    IconButton(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.size(44.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            modifier = Modifier.size(20.dp),
            tint = KoyomiColors.FgSecondary,
        )
    }
}
