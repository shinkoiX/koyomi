package app.koyomi.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.core.designsystem.KoyomiSpacing

@Composable
internal fun HomeHeader(
    showDesktopNavigation: Boolean,
    onAction: (HomeAction) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(KoyomiColors.Surface)
            .border(width = 0.5.dp, color = KoyomiColors.BorderSubtle)
            .padding(
                horizontal = KoyomiSpacing.HeaderHorizontal,
                vertical = KoyomiSpacing.HeaderVertical,
            ),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "koyomi",
            modifier = Modifier.clickable { onAction(HomeAction.OpenHome) },
            color = KoyomiColors.FgPrimary,
            fontSize = MaterialTheme.typography.titleLarge.fontSize,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.8).sp,
        )

        if (showDesktopNavigation) {
            Spacer(Modifier.width(40.dp))
            DesktopNavigation(onAction)
        }

        Spacer(Modifier.weight(1f))

        if (showDesktopNavigation) {
            SearchPill(onClick = { onAction(HomeAction.OpenSearch) })
            Spacer(Modifier.width(8.dp))
        } else {
            HeaderIconButton(
                label = "Search",
                onClick = { onAction(HomeAction.OpenSearch) },
            ) {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = null,
                    tint = KoyomiColors.FgSecondary,
                )
            }
        }

        HeaderIconButton(
            label = "Settings",
            onClick = { onAction(HomeAction.OpenSettings) },
        ) {
            Icon(
                imageVector = Icons.Outlined.Settings,
                contentDescription = null,
                tint = KoyomiColors.FgSecondary,
            )
        }
        HeaderIconButton(
            label = "Profile",
            onClick = { onAction(HomeAction.OpenProfile) },
        ) {
            Icon(
                imageVector = Icons.Outlined.Person,
                contentDescription = null,
                tint = KoyomiColors.FgSecondary,
            )
        }
    }
}

@Composable
private fun DesktopNavigation(onAction: (HomeAction) -> Unit) {
    Row(
        horizontalArrangement = Arrangement.spacedBy(28.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        NavigationLabel("Home", isActive = true) { onAction(HomeAction.OpenHome) }
        NavigationLabel("Library") { onAction(HomeAction.OpenLibrary) }
        NavigationLabel("Favorites") { onAction(HomeAction.OpenFavorites) }
    }
}

@Composable
private fun NavigationLabel(
    label: String,
    isActive: Boolean = false,
    onClick: () -> Unit,
) {
    Text(
        text = label,
        modifier = Modifier.clickable(onClick = onClick),
        color = if (isActive) KoyomiColors.FgPrimary else KoyomiColors.FgSecondary,
        style = MaterialTheme.typography.labelMedium,
    )
}

@Composable
private fun SearchPill(onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .width(240.dp)
            .height(42.dp)
            .background(KoyomiColors.SurfaceMuted, RoundedCornerShape(KoyomiRadii.Pill))
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = Icons.Outlined.Search,
            contentDescription = null,
            modifier = Modifier.size(18.dp),
            tint = KoyomiColors.FgTertiary,
        )
        Spacer(Modifier.width(10.dp))
        Text(
            text = "Search books",
            color = KoyomiColors.FgTertiary,
            style = MaterialTheme.typography.bodyMedium,
        )
    }
}

@Composable
private fun HeaderIconButton(
    label: String,
    onClick: () -> Unit,
    content: @Composable () -> Unit,
) {
    IconButton(
        onClick = onClick,
        modifier = Modifier.size(42.dp),
    ) {
        Box(
            modifier = Modifier
                .size(38.dp)
                .background(KoyomiColors.Surface, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            content()
        }
    }
}
