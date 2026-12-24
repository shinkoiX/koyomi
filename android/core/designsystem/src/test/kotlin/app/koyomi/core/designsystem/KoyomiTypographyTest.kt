package app.koyomi.core.designsystem

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import org.junit.Assert.assertEquals
import org.junit.Test

class KoyomiTypographyTest {
    @Test
    fun `text inherits the button and surface content color`() {
        for (typography in listOf(KoyomiAppTypography, KoyomiLegacyReaderTypography)) {
            assertEquals(Color.Unspecified, typography.bodyLarge.color)
            assertEquals(Color.Unspecified, typography.bodyMedium.color)
            assertEquals(Color.Unspecified, typography.labelLarge.color)
        }
    }

    @Test
    fun `header brand matches web typography metrics`() {
        assertEquals(20.sp, KoyomiTextStyles.BrandHeader.fontSize)
        assertEquals(28.sp, KoyomiTextStyles.BrandHeader.lineHeight)
        assertEquals(FontWeight.ExtraBold, KoyomiTextStyles.BrandHeader.fontWeight)
        assertEquals((-1).sp, KoyomiTextStyles.BrandHeader.letterSpacing)
    }

    @Test
    fun `login brand uses tight forty eight pixel line box`() {
        assertEquals(48.sp, KoyomiTextStyles.BrandDisplay.fontSize)
        assertEquals(48.sp, KoyomiTextStyles.BrandDisplay.lineHeight)
        assertEquals(FontWeight.ExtraBold, KoyomiTextStyles.BrandDisplay.fontWeight)
        assertEquals((-1.2).sp, KoyomiTextStyles.BrandDisplay.letterSpacing)
    }

    @Test
    fun `non reader theme defines web line heights`() {
        assertEquals(36.sp, KoyomiAppTypography.headlineMedium.lineHeight)
        assertEquals(28.sp, KoyomiAppTypography.titleLarge.lineHeight)
        assertEquals(24.sp, KoyomiAppTypography.bodyLarge.lineHeight)
        assertEquals(20.sp, KoyomiAppTypography.bodyMedium.lineHeight)
        assertEquals(16.sp, KoyomiAppTypography.labelSmall.lineHeight)
    }

    @Test
    fun `reader keeps previous typography metrics`() {
        assertEquals(TextUnit.Unspecified, KoyomiLegacyReaderTypography.titleLarge.lineHeight)
        assertEquals(TextUnit.Unspecified, KoyomiLegacyReaderTypography.bodyMedium.lineHeight)
    }
}
