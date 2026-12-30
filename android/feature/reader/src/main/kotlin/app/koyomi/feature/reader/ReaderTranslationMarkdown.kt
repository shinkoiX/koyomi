package app.koyomi.feature.reader

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.sp
import app.koyomi.core.designsystem.KoyomiColors
import com.mikepenz.markdown.compose.Markdown
import com.mikepenz.markdown.m3.markdownColor
import com.mikepenz.markdown.m3.markdownTypography
import com.mikepenz.markdown.model.markdownAnimations

@Composable
internal fun ReaderTranslationMarkdown(
    text: String,
    isStreaming: Boolean,
    muted: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val chunks = remember(text) { splitReaderTranslationMarkdownChunks(text) }
    val textColor = if (muted) KoyomiColors.FgTertiary else KoyomiColors.FgPrimary
    val bodyStyle = MaterialTheme.typography.bodyMedium.copy(
        color = textColor,
        fontSize = if (muted) 12.sp else 14.sp,
        lineHeight = if (muted) 20.sp else 28.sp,
    )
    val colors = markdownColor(
        text = textColor,
        codeBackground = KoyomiColors.SurfaceMuted,
        inlineCodeBackground = KoyomiColors.SurfaceMuted,
        dividerColor = KoyomiColors.BorderStrong,
        tableBackground = KoyomiColors.SurfaceMuted,
    )
    val typography = markdownTypography(
        h1 = bodyStyle.copy(fontSize = if (muted) 13.sp else 18.sp, fontWeight = FontWeight.SemiBold),
        h2 = bodyStyle.copy(fontSize = if (muted) 13.sp else 16.sp, fontWeight = FontWeight.SemiBold),
        h3 = bodyStyle.copy(fontWeight = FontWeight.SemiBold),
        h4 = bodyStyle.copy(fontWeight = FontWeight.SemiBold),
        h5 = bodyStyle.copy(fontWeight = FontWeight.SemiBold),
        h6 = bodyStyle.copy(fontWeight = FontWeight.SemiBold),
        text = bodyStyle,
        code = bodyStyle.copy(fontFamily = FontFamily.Monospace, fontSize = if (muted) 11.sp else 12.sp),
        inlineCode = bodyStyle.copy(fontFamily = FontFamily.Monospace, fontSize = if (muted) 11.sp else 12.sp),
        quote = bodyStyle.copy(color = KoyomiColors.FgSecondary, fontStyle = FontStyle.Italic),
        paragraph = bodyStyle,
        ordered = bodyStyle,
        bullet = bodyStyle,
        list = bodyStyle,
        textLink = TextLinkStyles(
            style = SpanStyle(
                color = KoyomiColors.Accent,
                fontWeight = FontWeight.Medium,
                textDecoration = TextDecoration.Underline,
            ),
        ),
        table = bodyStyle,
    )
    val animations = markdownAnimations(animateTextSize = { this })

    Column(modifier = modifier) {
        chunks.forEach { chunk ->
            key(chunk.startOffset) {
                if (chunk.isComplete || !isStreaming) {
                    Markdown(
                        content = chunk.text,
                        colors = colors,
                        typography = typography,
                        modifier = Modifier.fillMaxWidth(),
                        animations = animations,
                        immediate = true,
                    )
                } else {
                    Text(
                        text = chunk.text,
                        modifier = Modifier.fillMaxWidth(),
                        style = bodyStyle,
                    )
                }
            }
        }
    }
}
