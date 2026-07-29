package app.koyomi.core.designsystem

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp

enum class KoyomiTopLevelDestination {
    Home,
    Library,
    Favorites,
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
    hideFloatingNavigation: Boolean = false,
    content: @Composable (isWide: Boolean) -> Unit,
) {
    BoxWithConstraints(
        modifier = modifier
            .fillMaxSize()
            .background(KoyomiColors.Surface),
    ) {
        val showDesktopNavigation = maxWidth >= KoyomiBreakpoints.Large
        val isWide = maxWidth >= KoyomiBreakpoints.Medium
        var isFloatingNavigationVisible by remember { mutableStateOf(true) }
        var scrollDelta by remember { mutableFloatStateOf(0f) }
        val scrollConnection = remember {
            object : NestedScrollConnection {
                override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                    val verticalDelta = available.y
                    if (verticalDelta < 0f) {
                        if (scrollDelta > 0f) scrollDelta = 0f
                        scrollDelta += verticalDelta
                        if (scrollDelta < -8f) isFloatingNavigationVisible = false
                    } else if (verticalDelta > 0f) {
                        if (scrollDelta < 0f) scrollDelta = 0f
                        scrollDelta += verticalDelta
                        if (scrollDelta > 4f) isFloatingNavigationVisible = true
                    }
                    return Offset.Zero
                }
            }
        }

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
                    .nestedScroll(scrollConnection)
                    .background(KoyomiColors.Surface),
                contentAlignment = Alignment.TopCenter,
            ) {
                content(isWide)
            }
        }

        if (!showDesktopNavigation) {
            val showFloatingNavigation = isFloatingNavigationVisible && !hideFloatingNavigation
            val floatingNavigationProgress = animateFloatAsState(
                targetValue = if (showFloatingNavigation) 1f else 0f,
                animationSpec = tween(KoyomiDurations.Page.toInt()),
                label = "Floating navigation visibility",
            )
            Box(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(bottom = KoyomiSpacing.MobileNavigationBottom)
                    .graphicsLayer {
                        val progress = floatingNavigationProgress.value
                        alpha = progress
                        translationY = 24.dp.toPx() * (1f - progress)
                        compositingStrategy = CompositingStrategy.ModulateAlpha
                    },
            ) {
                KoyomiFloatingNavigation(
                    navigation = navigation,
                    enabled = showFloatingNavigation,
                )
            }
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
            .border(width = 1.dp, color = KoyomiColors.BorderSubtle)
            .padding(
                horizontal = KoyomiSpacing.HeaderHorizontal,
                vertical = KoyomiSpacing.HeaderVertical,
            ),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = stringResource(R.string.koyomi_brand),
            modifier = Modifier.clickable(onClick = navigation.onHome),
            color = KoyomiColors.FgPrimary,
            style = KoyomiTextStyles.BrandHeader,
        )

        if (showDesktopNavigation) {
            Spacer(Modifier.width(32.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(24.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                KoyomiTopLevelDestination.entries.forEach { destination ->
                    Text(
                        text = destination.localizedLabel(),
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
                    text = stringResource(R.string.koyomi_search_novels),
                    color = KoyomiColors.FgTertiary,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            Spacer(Modifier.width(8.dp))
        } else {
            HeaderAction(
                stringResource(R.string.koyomi_search),
                Icons.Outlined.Search,
                navigation.onSearch,
            )
        }

        HeaderAction(
            stringResource(R.string.koyomi_settings),
            Icons.Outlined.Settings,
            navigation.onSettings,
        )
        HeaderAction(
            stringResource(R.string.koyomi_profile),
            Icons.Outlined.Person,
            navigation.onProfile,
        )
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
        modifier = Modifier.size(40.dp),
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
    enabled: Boolean,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .koyomiShadow(12.dp, CircleShape)
            .border(1.dp, KoyomiColors.BorderSubtle, CircleShape),
        color = KoyomiColors.Surface.copy(alpha = 0.95f),
        shape = CircleShape,
    ) {
        Row(
            modifier = Modifier.padding(KoyomiSpacing.MobileNavigationPadding),
            horizontalArrangement = Arrangement.spacedBy(KoyomiSpacing.MobileNavigationGap),
        ) {
            FloatingNavigationItem(
                icon = Icons.Outlined.Home,
                label = stringResource(R.string.koyomi_home),
                selected = navigation.selected == KoyomiTopLevelDestination.Home,
                enabled = enabled,
                onClick = navigation.onHome,
            )
            FloatingNavigationItem(
                icon = Icons.Outlined.LocalLibrary,
                label = stringResource(R.string.koyomi_library),
                selected = navigation.selected == KoyomiTopLevelDestination.Library,
                enabled = enabled,
                onClick = navigation.onLibrary,
            )
            FloatingNavigationItem(
                icon = Icons.Outlined.FavoriteBorder,
                label = stringResource(R.string.koyomi_favorite),
                selected = navigation.selected == KoyomiTopLevelDestination.Favorites,
                enabled = enabled,
                onClick = navigation.onFavorites,
            )
        }
    }
}

@Composable
private fun KoyomiTopLevelDestination.localizedLabel(): String = stringResource(
    when (this) {
        KoyomiTopLevelDestination.Home -> R.string.koyomi_home
        KoyomiTopLevelDestination.Library -> R.string.koyomi_library
        KoyomiTopLevelDestination.Favorites -> R.string.koyomi_favorite
    },
)

@Composable
private fun FloatingNavigationItem(
    icon: ImageVector,
    label: String,
    selected: Boolean,
    enabled: Boolean,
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
            .clickable(enabled = enabled, onClick = onClick)
            .padding(12.dp),
        tint = if (selected) KoyomiColors.Surface else KoyomiColors.FgSecondary,
    )
}
