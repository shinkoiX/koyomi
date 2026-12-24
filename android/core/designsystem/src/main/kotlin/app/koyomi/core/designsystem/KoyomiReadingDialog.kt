package app.koyomi.core.designsystem

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun KoyomiReadingDialog(
    question: String,
    title: String,
    detail: String,
    confirmLabel: String?,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
    percent: Int? = null,
    pending: Boolean = false,
    error: String? = null,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = KoyomiColors.Surface,
        shape = RoundedCornerShape(KoyomiRadii.Dialog),
        title = {
            Text(question, fontSize = 18.sp, fontWeight = FontWeight.Bold)
        },
        text = {
            Column {
                Text(
                    title, color = KoyomiColors.FgPrimary,
                    fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                if (detail.isNotEmpty() || percent != null) {
                    Spacer(Modifier.height(4.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (detail.isNotEmpty()) {
                            Text(
                                detail, modifier = Modifier.weight(1f),
                                color = KoyomiColors.FgSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis,
                            )
                        }
                        if (percent != null) {
                            Text(
                                stringResource(R.string.koyomi_book_progress_percent, percent),
                                color = KoyomiColors.FgSecondary, fontWeight = FontWeight.Medium, maxLines = 1,
                            )
                        }
                    }
                }
                if (error != null) {
                    Spacer(Modifier.height(12.dp))
                    Text(error, color = KoyomiColors.Danger)
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !pending) {
                Text(stringResource(R.string.koyomi_stay_here), color = KoyomiColors.FgSecondary)
            }
        },
        confirmButton = {
            if (confirmLabel != null) {
                Button(
                    onClick = onConfirm,
                    enabled = !pending,
                    colors = koyomiButtonColors(),
                ) { Text(confirmLabel) }
            }
        },
    )
}
