package app.koyomi.feature.reader

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearOutSlowInEasing
import androidx.compose.animation.core.MutableTransitionState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.koyomi.core.designsystem.KoyomiColors
import kotlinx.coroutines.delay

internal enum class ReaderSheetMotion {
    Spring,
    ImageActions,
}

@Composable
internal fun ReaderAnimatedBottomSheet(
    onDismiss: () -> Unit,
    motion: ReaderSheetMotion,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.(requestDismiss: () -> Unit) -> Unit,
) {
    val visibility = remember {
        MutableTransitionState(false).apply { targetState = true }
    }
    var dismissing by remember { mutableStateOf(false) }
    val backdropInteractionSource = remember { MutableInteractionSource() }
    fun requestDismiss() {
        if (!dismissing) dismissing = true
    }
    LaunchedEffect(dismissing) {
        if (!dismissing) return@LaunchedEffect
        visibility.targetState = false
        delay(if (motion == ReaderSheetMotion.ImageActions) 200L else 300L)
        onDismiss()
    }

    Dialog(
        onDismissRequest = ::requestDismiss,
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        Box(modifier = modifier.fillMaxSize()) {
            AnimatedVisibility(
                visibleState = visibility,
                modifier = Modifier.fillMaxSize(),
                enter = fadeIn(tween(if (motion == ReaderSheetMotion.ImageActions) 160 else 200)),
                exit = fadeOut(tween(if (motion == ReaderSheetMotion.ImageActions) 160 else 200)),
            ) {
                Box(
                    Modifier
                        .fillMaxSize()
                        .background(KoyomiColors.Overlay.copy(alpha = 0.20f))
                        .clickable(
                            interactionSource = backdropInteractionSource,
                            indication = null,
                            onClick = ::requestDismiss,
                        ),
                )
            }
            AnimatedVisibility(
                visibleState = visibility,
                modifier = Modifier.align(Alignment.BottomCenter),
                enter = slideInVertically(
                    initialOffsetY = { it },
                    animationSpec = if (motion == ReaderSheetMotion.ImageActions) {
                        tween(200, easing = LinearOutSlowInEasing)
                    } else {
                        spring(dampingRatio = 0.88f, stiffness = 200f)
                    },
                ),
                exit = slideOutVertically(
                    targetOffsetY = { it },
                    animationSpec = if (motion == ReaderSheetMotion.ImageActions) {
                        tween(200, easing = LinearOutSlowInEasing)
                    } else {
                        spring(dampingRatio = 0.88f, stiffness = 200f)
                    },
                ),
            ) {
                Surface(
                    modifier = Modifier
                        .widthIn(max = 672.dp)
                        .fillMaxWidth(),
                    color = KoyomiColors.Surface,
                    contentColor = KoyomiColors.FgPrimary,
                    shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
                ) {
                    Box {
                        content(::requestDismiss)
                    }
                }
            }
        }
    }
}

@Composable
internal fun ReaderAnimatedSideDrawer(
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.(requestDismiss: () -> Unit) -> Unit,
) {
    val visibility = remember {
        MutableTransitionState(false).apply { targetState = true }
    }
    var dismissing by remember { mutableStateOf(false) }
    val backdropInteractionSource = remember { MutableInteractionSource() }
    fun requestDismiss() {
        if (!dismissing) dismissing = true
    }
    LaunchedEffect(dismissing) {
        if (!dismissing) return@LaunchedEffect
        visibility.targetState = false
        delay(300L)
        onDismiss()
    }

    Dialog(
        onDismissRequest = ::requestDismiss,
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        BoxWithConstraints(modifier = modifier.fillMaxSize()) {
            val drawerWidth = minOf(maxWidth * 0.8f, 320.dp)
            AnimatedVisibility(
                visibleState = visibility,
                modifier = Modifier.fillMaxSize(),
                enter = fadeIn(tween(200)),
                exit = fadeOut(tween(200)),
            ) {
                Box(
                    Modifier
                        .fillMaxSize()
                        .background(KoyomiColors.Overlay.copy(alpha = 0.20f))
                        .clickable(
                            interactionSource = backdropInteractionSource,
                            indication = null,
                            onClick = ::requestDismiss,
                        ),
                )
            }
            AnimatedVisibility(
                visibleState = visibility,
                modifier = Modifier.align(Alignment.CenterEnd),
                enter = slideInHorizontally(
                    initialOffsetX = { it },
                    animationSpec = spring(dampingRatio = 0.82f, stiffness = 200f),
                ),
                exit = slideOutHorizontally(
                    targetOffsetX = { it },
                    animationSpec = spring(dampingRatio = 0.82f, stiffness = 200f),
                ),
            ) {
                Surface(
                    modifier = Modifier
                        .fillMaxHeight()
                        .width(drawerWidth),
                    color = KoyomiColors.Surface,
                    contentColor = KoyomiColors.FgPrimary,
                    shadowElevation = 24.dp,
                ) {
                    Box {
                        content(::requestDismiss)
                    }
                }
            }
        }
    }
}
