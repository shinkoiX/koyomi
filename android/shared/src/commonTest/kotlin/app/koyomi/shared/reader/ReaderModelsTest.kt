package app.koyomi.shared.reader

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class ReaderModelsTest {
    private val pages = List(6) { index ->
        MangaPage(index = index, label = "Page ${index + 1}", aspectRatio = 0.7f)
    }

    @Test
    fun epubExposesAllFourLayoutCombinations() {
        assertEquals(
            setOf(
                EpubLayoutMode(EpubReadingDirection.Horizontal, EpubReadingMode.Scroll),
                EpubLayoutMode(EpubReadingDirection.Horizontal, EpubReadingMode.PageTurn),
                EpubLayoutMode(EpubReadingDirection.Vertical, EpubReadingMode.Scroll),
                EpubLayoutMode(EpubReadingDirection.Vertical, EpubReadingMode.PageTurn),
            ),
            epubLayoutModes.toSet(),
        )
    }

    @Test
    fun everyMangaLayoutAndDirectionPreservesEverySourcePage() {
        MangaPageLayout.entries.forEach { layout ->
            MangaReadingDirection.entries.forEach { direction ->
                listOf(false, true).forEach { includeCover ->
                    listOf(false, true).forEach { isLandscape ->
                        val spreads = resolveMangaSpreads(
                            pages = pages,
                            layout = layout,
                            direction = direction,
                            includeCoverInDoublePage = includeCover,
                            isLandscape = isLandscape,
                        )

                        assertEquals(
                            pages.map(MangaPage::index).toSet(),
                            spreads.flatMap(MangaSpread::pages).map(MangaPage::index).toSet(),
                        )
                    }
                }
            }
        }
    }

    @Test
    fun doublePageLayoutKeepsCoverSeparateAndOrdersRightToLeft() {
        val spreads = resolveMangaSpreads(
            pages = pages,
            layout = MangaPageLayout.Double,
            direction = MangaReadingDirection.RightToLeft,
            includeCoverInDoublePage = false,
            isLandscape = true,
        )

        assertEquals(listOf(0), spreads.first().pages.map(MangaPage::index))
        assertEquals(listOf(2, 1), spreads[1].pages.map(MangaPage::index))
    }

    @Test
    fun adaptiveLayoutUsesDoublePagesOnlyInLandscape() {
        val portrait = resolveMangaSpreads(
            pages,
            MangaPageLayout.Adaptive,
            MangaReadingDirection.LeftToRight,
            includeCoverInDoublePage = true,
            isLandscape = false,
        )
        val landscape = resolveMangaSpreads(
            pages,
            MangaPageLayout.Adaptive,
            MangaReadingDirection.LeftToRight,
            includeCoverInDoublePage = true,
            isLandscape = true,
        )

        assertTrue(portrait.all { spread -> spread.pages.size == 1 })
        assertTrue(landscape.all { spread -> spread.pages.size == 2 })
    }

    @Test
    fun adaptiveServerLayoutUsesTheSharedDesktopWidthThreshold() {
        assertEquals(MangaResolvedPageLayout.Single, MangaPageLayout.Adaptive.resolve(1_023f))
        assertEquals(MangaResolvedPageLayout.Double, MangaPageLayout.Adaptive.resolve(1_024f))
        assertEquals(MangaResolvedPageLayout.Original, MangaPageLayout.Original.resolve(400f))
    }

    @Test
    fun selectionReportsWhetherItCrossesAPageBoundary() {
        assertTrue(EpubSelection("two pages", 2, 3).spansPages)
        assertFalse(EpubSelection("one page", 2, 2).spansPages)
    }

    @Test
    fun largeMangaKeepsEveryPageInAStableSpread() {
        val largePublication = List(500) { index ->
            MangaPage(index, "Page ${index + 1}", 0.7f)
        }

        val spreads = resolveMangaSpreads(
            pages = largePublication,
            layout = MangaPageLayout.Double,
            direction = MangaReadingDirection.RightToLeft,
            includeCoverInDoublePage = false,
            isLandscape = true,
        )

        assertEquals(251, spreads.size)
        assertEquals(
            largePublication.map(MangaPage::index).toSet(),
            spreads.flatMap(MangaSpread::pages).map(MangaPage::index).toSet(),
        )
    }
}
