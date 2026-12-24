package app.koyomi.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class VolumeInfo(
    val number: Double?,
    val title: String?,
    val subtitle: String?,
)

fun Double.volumeText(): String = toString().removeSuffix(".0")

@Composable
fun volumeLabel(number: Double): String =
    stringResource(R.string.koyomi_volume_label, number.volumeText())

internal data class BookCaptionText(
    val heading: String,
    val subtitle: String? = null,
    val detail: String? = null,
)

internal fun bookCaptionText(
    title: String,
    info: VolumeInfo?,
    label: String?,
    compact: Boolean = false,
    seriesTitle: String? = null,
    detail: String? = null,
): BookCaptionText {
    if (info == null || label == null) {
        return BookCaptionText(if (compact) info?.subtitle ?: title else title, detail = detail)
    }
    if (seriesTitle == null) {
        return BookCaptionText(label, if (compact) info.subtitle else info.title, detail)
    }
    val heading = info.title?.takeUnless { it == info.subtitle } ?: seriesTitle
    if (info.subtitle != null && info.subtitle != heading) {
        return BookCaptionText(heading, "$label · ${info.subtitle}")
    }
    return BookCaptionText(heading, label, detail)
}

@Composable
fun KoyomiBookCaption(
    title: String,
    info: VolumeInfo?,
    modifier: Modifier = Modifier,
    compact: Boolean = false,
    current: Boolean = false,
    seriesTitle: String? = null,
    detail: String? = null,
) {
    val caption = bookCaptionText(title, info, info?.number?.let { volumeLabel(it) }, compact, seriesTitle, detail)
    val seriesGrid = seriesTitle != null
    Column(modifier = modifier) {
        CaptionHeading(caption.heading, current, singleLine = seriesGrid || (current && info?.number != null))
        if (seriesGrid && caption.subtitle != null) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(top = 2.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                CaptionDetail(caption.subtitle, Modifier.weight(1f), maxLines = 1)
                if (caption.detail != null) CaptionDetail(caption.detail, maxLines = 1)
            }
        } else {
            if (caption.subtitle != null) CaptionDetail(caption.subtitle, Modifier.padding(top = 2.dp))
            if (caption.detail != null) CaptionDetail(caption.detail, maxLines = 1)
        }
    }
}

@Composable
private fun CaptionDetail(text: String, modifier: Modifier = Modifier, maxLines: Int = 2) {
    Text(
        text = text,
        modifier = modifier,
        color = KoyomiColors.FgSecondary,
        fontSize = 12.sp,
        lineHeight = 16.sp,
        fontWeight = FontWeight.Medium,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
    )
}

@Composable
private fun CaptionHeading(primary: String, current: Boolean, singleLine: Boolean) {
    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(
            text = primary,
            modifier = Modifier.weight(1f, fill = false),
            color = KoyomiColors.FgPrimary,
            fontSize = 14.sp,
            autoSize = if (current && singleLine) TextAutoSize.StepBased(11.sp, 14.sp, 1.sp) else null,
            lineHeight = 20.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = if (singleLine) 1 else 2,
            overflow = TextOverflow.Ellipsis,
        )
        if (current) {
            Text(
                text = stringResource(R.string.koyomi_current),
                modifier = Modifier.padding(top = 2.dp)
                    .background(KoyomiColors.AccentSoft, CircleShape)
                    .padding(horizontal = 4.dp, vertical = 2.dp),
                color = KoyomiColors.AccentStrong,
                fontSize = 10.sp,
                letterSpacing = (-0.25).sp,
                lineHeight = 12.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}
