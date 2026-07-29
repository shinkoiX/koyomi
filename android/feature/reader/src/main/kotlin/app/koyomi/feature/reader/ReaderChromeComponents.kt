package app.koyomi.feature.reader

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import app.koyomi.core.designsystem.KoyomiRadii
import app.koyomi.feature.reader.R
import java.util.Locale
import kotlin.math.roundToInt
import kotlinx.coroutines.delay

@Stable
internal class ReaderChromeState {
    var isVisible by mutableStateOf(false)
        private set
    var activityKey by mutableIntStateOf(0)
        private set

    fun toggle() {
        isVisible = !isVisible
        activityKey += 1
    }

    fun activity() {
        activityKey += 1
    }

    fun hide() {
        isVisible = false
        activityKey += 1
    }
}

@Composable
internal fun rememberReaderChromeState(
    holdVisible: Boolean = false,
): ReaderChromeState {
    val state = remember { ReaderChromeState() }
    LaunchedEffect(state.isVisible, state.activityKey, holdVisible) {
        if (!state.isVisible || holdVisible) return@LaunchedEffect
        delay(ReaderChromeAutoHideDurationMs)
        state.hide()
    }
    return state
}

@Composable
internal fun ReaderResponsiveChrome(
    visible: Boolean,
    tablet: Boolean,
    title: String,
    contentTitle: String,
    contentsIcon: ImageVector,
    contentsDescription: String,
    onBack: () -> Unit,
    onOpenContents: () -> Unit,
    onOpenSettings: () -> Unit,
    onActivity: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Box(modifier = modifier) {
        if (tablet) {
            AnimatedVisibility(
                visible = visible,
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .navigationBarsPadding()
                    .padding(end = 16.dp, bottom = 96.dp),
                enter = slideInHorizontally(
                    animationSpec = tween(ReaderRailMotionDurationMs),
                    initialOffsetX = { it },
                ) + fadeIn(tween(ReaderRailMotionDurationMs)),
                exit = slideOutHorizontally(
                    animationSpec = tween(ReaderRailMotionDurationMs),
                    targetOffsetX = { it },
                ) + fadeOut(tween(ReaderRailMotionDurationMs)),
            ) {
                ReaderActionRail(
                    contentsIcon = contentsIcon,
                    contentsDescription = contentsDescription,
                    onBack = {
                        onActivity()
                        onBack()
                    },
                    onOpenContents = {
                        onActivity()
                        onOpenContents()
                    },
                    onOpenSettings = {
                        onActivity()
                        onOpenSettings()
                    },
                )
            }
        } else {
            AnimatedVisibility(
                visible = visible,
                modifier = Modifier.align(Alignment.TopCenter),
                enter = slideInVertically(
                    animationSpec = tween(ReaderChromeMotionDurationMs),
                    initialOffsetY = { -it },
                ),
                exit = slideOutVertically(
                    animationSpec = tween(ReaderChromeMotionDurationMs),
                    targetOffsetY = { -it },
                ),
            ) {
                ReaderMobileTopBar(
                    title = title,
                    contentTitle = contentTitle,
                    contentsIcon = contentsIcon,
                    contentsDescription = contentsDescription,
                    onBack = {
                        onActivity()
                        onBack()
                    },
                    onOpenContents = {
                        onActivity()
                        onOpenContents()
                    },
                    onOpenSettings = {
                        onActivity()
                        onOpenSettings()
                    },
                )
            }
        }
    }
}

@Composable
private fun ReaderMobileTopBar(
    title: String,
    contentTitle: String,
    contentsIcon: ImageVector,
    contentsDescription: String,
    onBack: () -> Unit,
    onOpenContents: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = KoyomiColors.Surface.copy(alpha = 0.95f),
        shadowElevation = 2.dp,
    ) {
        Row(
            modifier = Modifier
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            ReaderChromeButton(
                icon = ReaderIcons.ArrowLeft,
                description = stringResource(R.string.reader_back),
                onClick = onBack,
                iconSize = 20.dp,
            )
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    text = title.uppercase(Locale.ROOT),
                    color = KoyomiColors.FgTertiary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 1.2.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center,
                )
                Text(
                    text = contentTitle,
                    modifier = Modifier.padding(top = 2.dp),
                    color = KoyomiColors.FgPrimary,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    textAlign = TextAlign.Center,
                )
            }
            ReaderChromeButton(
                icon = contentsIcon,
                description = contentsDescription,
                onClick = onOpenContents,
                iconSize = 20.dp,
            )
            ReaderChromeButton(
                icon = ReaderIcons.Settings,
                description = stringResource(R.string.reader_reading_settings),
                onClick = onOpenSettings,
                iconSize = 20.dp,
            )
        }
    }
}

@Composable
private fun ReaderActionRail(
    contentsIcon: ImageVector,
    contentsDescription: String,
    onBack: () -> Unit,
    onOpenContents: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        ReaderRailButton(
            icon = ReaderIcons.ArrowLeft,
            description = stringResource(R.string.reader_back),
            onClick = onBack,
        )
        ReaderRailButton(
            icon = ReaderIcons.Settings,
            description = stringResource(R.string.reader_reading_settings),
            onClick = onOpenSettings,
        )
        ReaderRailButton(
            icon = contentsIcon,
            description = contentsDescription,
            onClick = onOpenContents,
        )
    }
}

@Composable
private fun ReaderChromeButton(
    icon: ImageVector,
    description: String,
    onClick: () -> Unit,
    iconSize: Dp,
) {
    IconButton(onClick = onClick) {
        Icon(
            imageVector = icon,
            contentDescription = description,
            tint = KoyomiColors.FgSecondary,
            modifier = Modifier.size(iconSize),
        )
    }
}

@Composable
private fun ReaderRailButton(
    icon: ImageVector,
    description: String,
    onClick: () -> Unit,
) {
    Surface(
        modifier = Modifier.size(56.dp),
        color = KoyomiColors.Surface,
        shape = RoundedCornerShape(16.dp),
        shadowElevation = 8.dp,
    ) {
        ReaderChromeButton(icon, description, onClick, iconSize = 24.dp)
    }
}

@Composable
internal fun ReaderProgressPill(
    visible: Boolean,
    currentIndex: Int,
    count: Int,
    reversed: Boolean,
    onIndexChange: (Int) -> Unit,
    onActivity: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AnimatedVisibility(
        visible = visible,
        modifier = modifier,
        enter = fadeIn(tween(ReaderChromeMotionDurationMs)),
        exit = fadeOut(tween(ReaderChromeMotionDurationMs)),
    ) {
        Surface(
            modifier = Modifier
                .navigationBarsPadding()
                .padding(horizontal = 24.dp, vertical = 24.dp)
                .widthIn(max = 512.dp)
                .fillMaxWidth(),
            color = KoyomiColors.Surface.copy(alpha = 0.95f),
            shape = RoundedCornerShape(KoyomiRadii.Pill),
            border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
            shadowElevation = 8.dp,
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "${currentIndex + 1} / ${count.coerceAtLeast(1)}",
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                ReaderProgressControl(
                    currentIndex = currentIndex,
                    count = count,
                    reversed = reversed,
                    onIndexChange = {
                        onActivity()
                        onIndexChange(it)
                    },
                    modifier = Modifier
                        .weight(1f)
                        .height(18.dp),
                )
                Text(
                    text = "${
                        ((currentIndex + 1f) / count.coerceAtLeast(1) * 100).roundToInt()
                    }%",
                    color = KoyomiColors.FgSecondary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                )
            }
        }
    }
}
