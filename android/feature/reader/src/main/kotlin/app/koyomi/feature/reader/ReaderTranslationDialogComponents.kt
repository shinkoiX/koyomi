package app.koyomi.feature.reader

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors

@Composable
internal fun TranslationDialogHeader(
    statusText: String,
    modelOptions: List<String>,
    selectedModel: String,
    modelMenuOpen: Boolean,
    onModelMenuOpenChange: (Boolean) -> Unit,
    onModelChange: (String) -> Unit,
    showRetry: Boolean,
    onRetry: () -> Unit,
    canCopy: Boolean,
    copied: Boolean,
    onCopy: () -> Unit,
    onClose: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(start = 20.dp, end = 10.dp, top = 14.dp, bottom = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = stringResource(R.string.reader_translation),
                color = KoyomiColors.FgPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
            )
            if (statusText.isNotEmpty()) {
                Text(
                    text = statusText,
                    modifier = Modifier.padding(top = 2.dp),
                    color = KoyomiColors.FgTertiary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.labelSmall.copy(fontFeatureSettings = "tnum"),
                )
            }
        }

        if (modelOptions.isNotEmpty()) {
            Box {
                Surface(
                    onClick = { onModelMenuOpenChange(true) },
                    shape = CircleShape,
                    color = KoyomiColors.SurfaceMuted,
                    border = BorderStroke(1.dp, KoyomiColors.BorderSubtle),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Icon(
                            imageVector = ReaderIcons.Bot,
                            contentDescription = stringResource(R.string.reader_translation_model),
                            tint = KoyomiColors.FgSecondary,
                            modifier = Modifier.size(14.dp),
                        )
                        Text(
                            text = selectedModel.ifEmpty { modelOptions.first() },
                            modifier = Modifier.widthIn(max = 96.dp),
                            color = KoyomiColors.FgSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = MaterialTheme.typography.labelSmall,
                        )
                        Icon(
                            imageVector = ReaderIcons.ChevronDown,
                            contentDescription = null,
                            tint = KoyomiColors.FgTertiary,
                            modifier = Modifier.size(12.dp),
                        )
                    }
                }
                DropdownMenu(
                    expanded = modelMenuOpen,
                    onDismissRequest = { onModelMenuOpenChange(false) },
                    containerColor = KoyomiColors.Surface,
                ) {
                    modelOptions.forEach { model ->
                        DropdownMenuItem(
                            text = {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Text(
                                        text = model,
                                        modifier = Modifier.weight(1f, fill = false),
                                        color = if (model == selectedModel) {
                                            KoyomiColors.FgPrimary
                                        } else {
                                            KoyomiColors.FgSecondary
                                        },
                                        style = MaterialTheme.typography.bodySmall.copy(
                                            fontWeight = if (model == selectedModel) {
                                                FontWeight.Medium
                                            } else {
                                                FontWeight.Normal
                                            },
                                        ),
                                    )
                                    if (model == selectedModel) {
                                        Icon(
                                            imageVector = ReaderIcons.Check,
                                            contentDescription = null,
                                            tint = KoyomiColors.Accent,
                                            modifier = Modifier.size(14.dp),
                                        )
                                    }
                                }
                            },
                            onClick = {
                                onModelMenuOpenChange(false)
                                onModelChange(model)
                            },
                        )
                    }
                }
            }
        }

        if (showRetry) {
            IconButton(
                onClick = onRetry,
                modifier = Modifier.size(34.dp),
            ) {
                Icon(
                    imageVector = ReaderIcons.RotateCounterClockwise,
                    contentDescription = stringResource(R.string.reader_retry),
                    tint = KoyomiColors.FgTertiary,
                    modifier = Modifier.size(16.dp),
                )
            }
        }

        IconButton(
            onClick = onCopy,
            enabled = canCopy,
            modifier = Modifier.size(34.dp),
        ) {
            Icon(
                imageVector = if (copied) ReaderIcons.Check else ReaderIcons.Copy,
                contentDescription = stringResource(
                    if (copied) R.string.reader_translation_copied else R.string.reader_copy,
                ),
                tint = when {
                    copied -> KoyomiColors.Success
                    canCopy -> KoyomiColors.FgTertiary
                    else -> KoyomiColors.FgTertiary.copy(alpha = 0.4f)
                },
                modifier = Modifier.size(16.dp),
            )
        }

        IconButton(
            onClick = onClose,
            modifier = Modifier.size(34.dp),
        ) {
            Icon(
                imageVector = ReaderIcons.Close,
                contentDescription = stringResource(R.string.reader_close),
                tint = KoyomiColors.FgTertiary,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

@Composable
internal fun TranslationThinkingSection(
    thinkingText: String,
    expanded: Boolean,
    isStreaming: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier) {
        Row(
            modifier = Modifier
                .clickable(role = Role.Button, onClick = onToggle)
                .padding(vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Icon(
                imageVector = if (expanded) ReaderIcons.ChevronDown else ReaderIcons.ChevronRight,
                contentDescription = null,
                tint = KoyomiColors.FgTertiary,
                modifier = Modifier.size(14.dp),
            )
            Text(
                text = stringResource(R.string.reader_thinking),
                color = KoyomiColors.FgTertiary,
                style = MaterialTheme.typography.labelSmall.copy(
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                ),
            )
        }
        AnimatedVisibility(visible = expanded) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp)
                    .height(IntrinsicSize.Min),
            ) {
                Box(
                    modifier = Modifier
                        .width(2.dp)
                        .fillMaxHeight()
                        .background(KoyomiColors.BorderStrong),
                )
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .padding(start = 12.dp),
                ) {
                    ReaderTranslationMarkdown(
                        text = thinkingText,
                        isStreaming = isStreaming,
                        muted = true,
                    )
                }
            }
        }
    }
}

@Composable
internal fun TranslationLoadingSkeleton() {
    val transition = rememberInfiniteTransition(label = "translationSkeleton")
    val pulseAlpha by transition.animateFloat(
        initialValue = 1f,
        targetValue = 0.45f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 800, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "skeletonAlpha",
    )
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp)
            .alpha(pulseAlpha),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(12.dp)
                .background(KoyomiColors.SurfaceMuted, CircleShape),
        )
        Box(
            modifier = Modifier
                .fillMaxWidth(0.75f)
                .height(12.dp)
                .background(KoyomiColors.SurfaceMuted, CircleShape),
        )
        Box(
            modifier = Modifier
                .fillMaxWidth(0.50f)
                .height(12.dp)
                .background(KoyomiColors.SurfaceMuted, CircleShape),
        )
    }
}

@Composable
internal fun TranslationErrorBanner(
    message: String,
    onRetry: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        color = KoyomiColors.DangerSoft,
        border = BorderStroke(1.dp, KoyomiColors.DangerBorder),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(
                text = message,
                modifier = Modifier.weight(1f),
                color = KoyomiColors.Danger,
                style = MaterialTheme.typography.bodySmall,
            )
            Surface(
                onClick = onRetry,
                shape = CircleShape,
                color = KoyomiColors.Surface,
                border = BorderStroke(1.dp, KoyomiColors.DangerBorder),
            ) {
                Text(
                    text = stringResource(R.string.reader_retry),
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    color = KoyomiColors.Danger,
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Medium),
                )
            }
        }
    }
}

@Composable
internal fun FloatingCancelPill(
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Surface(
        onClick = onCancel,
        modifier = modifier.height(36.dp),
        shape = CircleShape,
        color = KoyomiColors.Surface.copy(alpha = 0.96f),
        border = BorderStroke(1.dp, KoyomiColors.BorderStrong),
        shadowElevation = 2.dp,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            CancelSpinnerStopIcon()
            Text(
                text = stringResource(R.string.reader_cancel),
                color = KoyomiColors.FgSecondary,
                style = MaterialTheme.typography.labelSmall.copy(
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                ),
            )
        }
    }
}

@Composable
private fun CancelSpinnerStopIcon() {
    val transition = rememberInfiniteTransition(label = "cancelRingSpin")
    val startAngle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1_000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "cancelRingAngle",
    )
    val tint = KoyomiColors.FgSecondary
    Canvas(modifier = Modifier.size(16.dp)) {
        val strokeWidth = 1.4.dp.toPx()
        val inset = strokeWidth / 2f
        val arcSize = Size(size.width - strokeWidth, size.height - strokeWidth)
        drawArc(
            color = tint.copy(alpha = 0.2f),
            startAngle = 0f,
            sweepAngle = 360f,
            useCenter = false,
            topLeft = Offset(inset, inset),
            size = arcSize,
            style = Stroke(width = strokeWidth),
        )
        drawArc(
            color = tint,
            startAngle = startAngle - 90f,
            sweepAngle = 110f,
            useCenter = false,
            topLeft = Offset(inset, inset),
            size = arcSize,
            style = Stroke(width = strokeWidth, cap = StrokeCap.Round),
        )
        val stopSize = size.minDimension * 0.30f
        val stopOffset = (size.minDimension - stopSize) / 2f
        drawRoundRect(
            color = tint,
            topLeft = Offset(stopOffset, stopOffset),
            size = Size(stopSize, stopSize),
            cornerRadius = CornerRadius(1.dp.toPx(), 1.dp.toPx()),
        )
    }
}
