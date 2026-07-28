package app.koyomi.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocalLibrary
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

enum class KoyomiTopLevelDestination(val label: String) {
    Home("Home"),
    Library("Library"),
    Favorites("Favorites"),
}

data class KoyomiAppNavigation(
    val selected: KoyomiTopLevelDestination?,
    val onHome: () -> Unit,
    val onLibrary: () -> Unit,
    val onFavorites: () -> Unit,
    val onSearch: () -> Unit,
    val onSettings: () -> Unit,
    val onProfile: () -> Unit,
    val desktopSearch: (@Composable () -> Unit)? = null,
)

@Composable
fun KoyomiAppShell(
    navigation: KoyomiAppNavigation,
    modifier: Modifier = Modifier,
    content: @Composable (isWide: Boolean) -> Unit,
) {
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .background(KoyomiColors.Surface),
    ) {
        val showDesktopNavigation = maxWidth >= KoyomiBreakpoints.Large ||
            (maxWidth >= KoyomiBreakpoints.Medium && maxHeight < KoyomiBreakpoints.Small)
        val isWide = maxWidth >= KoyomiBreakpoints.Medium

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
        ) {
        KoyomiAppHeader(
            navigation = navigation,
            showDesktopNavigation = showDesktopNavigation,
            showInlineSearch = isWide,
        )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(KoyomiColors.Surface),
                contentAlignment = Alignment.TopCenter,
            ) {
                content(isWide)
            }
        }

        if (!showDesktopNavigation) {
            KoyomiFloatingNavigation(
                navigation = navigation,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = KoyomiSpacing.MobileNavigationBottom),
            )
        }
    }
}

@Composable
private fun KoyomiAppHeader(
    navigation: KoyomiAppNavigation,
    showDesktopNavigation: Boolean,
    showInlineSearch: Boolean,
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
            modifier = Modifier.clickable(onClick = navigation.onHome),
            color = KoyomiColors.FgPrimary,
            fontSize = MaterialTheme.typography.titleLarge.fontSize,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = (-0.8).sp,
        )

        if (showDesktopNavigation) {
            Spacer(Modifier.width(40.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(28.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                KoyomiTopLevelDestination.entries.forEach { destination ->
                    Text(
                        text = destination.label,
                        modifier = Modifier.clickable {
                            when (destination) {
                                KoyomiTopLevelDestination.Home -> navigation.onHome()
                                KoyomiTopLevelDestination.Library -> navigation.onLibrary()
                                KoyomiTopLevelDestination.Favorites -> navigation.onFavorites()
                            }
                        },
                        color = if (navigation.selected == destination) {
                            KoyomiColors.FgPrimary
                        } else {
                            KoyomiColors.FgSecondary
                        },
                        style = MaterialTheme.typography.labelMedium,
                    )
                }
            }
        }

        Spacer(Modifier.weight(1f))

        if (showInlineSearch) {
            navigation.desktopSearch?.invoke() ?: Row(
                modifier = Modifier
                    .width(256.dp)
                    .height(42.dp)
                    .background(KoyomiColors.SurfaceMuted, RoundedCornerShape(KoyomiRadii.Pill))
                    .clickable(onClick = navigation.onSearch)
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
                    text = "Search novels...",
                    color = KoyomiColors.FgTertiary,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            Spacer(Modifier.width(8.dp))
        } else {
            HeaderAction("Search", Icons.Outlined.Search, navigation.onSearch)
        }

        HeaderAction("Settings", Icons.Outlined.Settings, navigation.onSettings)
        HeaderAction("Profile", Icons.Outlined.Person, navigation.onProfile)
    }
}

@Composable
private fun HeaderAction(
    label: String,
    icon: ImageVector,
    onClick: () -> Unit,
) {
    IconButton(
        onClick = onClick,
        modifier = Modifier.size(42.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = KoyomiColors.FgSecondary,
        )
    }
}

@Composable
private fun KoyomiFloatingNavigation(
    navigation: KoyomiAppNavigation,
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
                selected = navigation.selected == KoyomiTopLevelDestination.Home,
                onClick = navigation.onHome,
            )
            FloatingNavigationItem(
                icon = Icons.Outlined.LocalLibrary,
                label = "Library",
                selected = navigation.selected == KoyomiTopLevelDestination.Library,
                onClick = navigation.onLibrary,
            )
            FloatingNavigationItem(
                icon = Icons.Outlined.FavoriteBorder,
                label = "Favorites",
                selected = navigation.selected == KoyomiTopLevelDestination.Favorites,
                onClick = navigation.onFavorites,
            )
        }
    }
}

@Composable
private fun FloatingNavigationItem(
    icon: ImageVector,
    label: String,
    selected: Boolean,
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
