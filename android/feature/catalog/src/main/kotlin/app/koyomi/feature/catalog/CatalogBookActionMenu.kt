package app.koyomi.feature.catalog

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import app.koyomi.core.designsystem.KoyomiBookActionMenu

@Composable
internal fun CatalogBookActionMenu(
    book: CatalogBook,
    isCompletedPending: Boolean,
    isFavoritePending: Boolean,
    isSelected: Boolean,
    selectionMode: Boolean,
    onOpen: () -> Unit,
    onSelect: () -> Unit,
    onToggleCompleted: () -> Unit,
    onToggleFavorite: () -> Unit,
    openRequest: Int,
    onVisibilityChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
) {
    KoyomiBookActionMenu(
        isCompleted = book.isCompleted,
        isFavorite = book.isFavorite,
        isCompletedPending = isCompletedPending,
        isFavoritePending = isFavoritePending,
        isSelected = isSelected,
        selectionMode = selectionMode,
        onOpen = onOpen,
        onSelect = onSelect,
        onToggleCompleted = onToggleCompleted,
        onToggleFavorite = onToggleFavorite,
        openRequest = openRequest,
        onVisibilityChange = onVisibilityChange,
        modifier = modifier,
    )
}
