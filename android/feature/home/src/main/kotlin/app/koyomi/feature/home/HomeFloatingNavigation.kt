package app.koyomi.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSizes
import app.koyomi.core.designsystem.KoyomiSpacing

@Composable
internal fun HomeFloatingNavigation(
    onAction: (HomeAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .shadow(12.dp, CircleShape)
            .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        color = KoyomiColors.Surface.copy(alpha = 0.96f),
        shape = CircleShape,
    ) {
        Row(
            modifier = Modifier.padding(KoyomiSpacing.MobileNavigationPadding),
            horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.MobileNavigationGap),
        ) {
            FloatingNavigationItem(
                icon = Icons.Outlined.Home,
                label = "Home",
                selected = true,
                onClick = { onAction(HomeAction.OpenHome) },
            )
            FloatingNavigationItem(
                icon = Icons.Outlined.LocalLibrary,
                label = "Library",
                onClick = { onAction(HomeAction.OpenLibrary) },
            )
            FloatingNavigationItem(
                icon = Icons.Outlined.FavoriteBorder,
                label = "Favorites",
                onClick = { onAction(HomeAction.OpenFavorites) },
            )
        }
    }
}

@Composable
private fun FloatingNavigationItem(
    icon: ImageVector,
    label: String,
    selected: Boolean = false,
    onClick: () -> Unit,
) {
    Icon(
        imageVector = icon,
        contentDescription = label,
        modifier = Modifier
            .size(KoyomiSizes.MobileNavigationItem)
            .background(
                color = if (selected) KoyomiColors.FgPrimary else KoyomiColors.Surface,
                shape = CircleShape,
            )
            .clickable(onClick = onClick)
            .padding(12.dp),
        tint = if (selected) KoyomiColors.Surface else KoyomiColors.FgSecondary,
    )
}
