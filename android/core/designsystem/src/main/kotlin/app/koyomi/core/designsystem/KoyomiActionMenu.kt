package app.koyomi.core.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun KoyomiActionMenu(
    expanded: Boolean,
    onDismissRequest: () -> Unit,
    content: @Composable () -> Unit,
) {
    DropdownMenu(
        expanded = expanded,
        onDismissRequest = onDismissRequest,
        modifier = Modifier
            .widthIn(min = KoyomiSizes.LibraryMenuMinWidth, max = KoyomiSizes.LibraryMenuMaxWidth)
            .libraryMenuSurface(),
        shape = RoundedCornerShape(KoyomiRadii.Control),
        containerColor = Color.Transparent,
        tonalElevation = 0.dp,
        shadowElevation = 8.dp,
        border = BorderStroke(0.5.dp, KoyomiColors.BorderStrong.copy(alpha = 0.66f)),
    ) {
        content()
    }
}

@Composable
fun KoyomiMenuItem(
    label: String,
    icon: ImageVector,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    val alpha = if (enabled) 1f else 0.4f
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .heightIn(min = KoyomiSizes.LibraryMenuItemHeight)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            modifier = Modifier.size(KoyomiSizes.IconSmall),
            tint = KoyomiColors.MenuIcon.copy(alpha = alpha),
        )
        Text(
            text = label,
            color = KoyomiColors.MenuText.copy(alpha = alpha),
            fontSize = KoyomiFontSizes.Caption,
            lineHeight = 16.sp,
            fontWeight = FontWeight.Medium,
            style = LocalTextStyle.current.copy(lineBreak = LineBreak.Heading),
        )
    }
}

@Composable
fun KoyomiMenuDivider() {
    HorizontalDivider(
        modifier = Modifier.padding(start = 36.dp, end = 12.dp),
        color = KoyomiColors.BorderStrong.copy(alpha = KoyomiRatios.LibraryMenuDividerOpacity),
    )
}
