package app.koyomi.shared.reader

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

class ReaderDirectoryTest {
    private val chapters = listOf(
        ReaderContentItem("ch-1", "Chapter 1", 0, false, null, null, null),
        ReaderContentItem("ch-2", "Chapter 2", 1, false, null, null, null),
    )

    private val seriesVolumes = listOf(
        ReaderSeriesVolumeItem("b-1", "Vol. 1", volumeNumber = 1.0, isActive = true),
        ReaderSeriesVolumeItem("b-2", "Vol. 2", volumeNumber = 2.0, isActive = false),
    )

    @Test
    fun prioritizesContentsWithTabsWhenBothTocAndVolumesExist() {
        val sections = resolveReaderTocSections(chapters, hasExplicitToc = true, volumes = seriesVolumes)
        assertTrue(sections.hasToc)
        assertTrue(sections.hasVolumes)
        assertTrue(sections.hasTabs)
        assertEquals(ReaderTocTab.Contents, sections.defaultTab)
        assertEquals(chapters, sections.displayItems)
    }

    @Test
    fun showsContentsDirectlyWithoutTabsWhenOnlyTocExists() {
        val sections = resolveReaderTocSections(chapters, hasExplicitToc = true, volumes = emptyList())
        assertTrue(sections.hasToc)
        assertFalse(sections.hasVolumes)
        assertFalse(sections.hasTabs)
        assertEquals(ReaderTocTab.Contents, sections.defaultTab)
        assertEquals(chapters, sections.displayItems)
    }

    @Test
    fun showsVolumesDirectlyWithoutTabsWhenNoTocExists() {
        val sections = resolveReaderTocSections(listOf(chapters.first()), hasExplicitToc = false, volumes = seriesVolumes)
        assertFalse(sections.hasToc)
        assertTrue(sections.hasVolumes)
        assertFalse(sections.hasTabs)
        assertEquals(ReaderTocTab.Volumes, sections.defaultTab)
        assertTrue(sections.displayItems.isEmpty())
    }

    @Test
    fun fallsBackToEmptyOrSingleChapterWhenNeitherExists() {
        val empty = resolveReaderTocSections(emptyList(), hasExplicitToc = false, volumes = emptyList())
        assertFalse(empty.hasTabs)
        assertEquals(ReaderTocTab.Contents, empty.defaultTab)
        assertTrue(empty.displayItems.isEmpty())

        val single = resolveReaderTocSections(listOf(chapters.first()), hasExplicitToc = false, volumes = emptyList())
        assertFalse(single.hasTabs)
        assertEquals(ReaderTocTab.Contents, single.defaultTab)
        assertEquals(listOf(chapters.first()), single.displayItems)
    }

    @Test
    fun flattensSingleVolumeChapterEntriesAndGroupsMultiVolumeChapters() {
        val entry = ReaderEntry("vol-1", "Opening", 0)
        val singleVolume = listOf(
            ReaderContentItem("vol-1", "Volume 1", 0, false, null, 20, null, entries = listOf(entry)),
        )
        val singleDirectory = readerDirectory(singleVolume, "vol-1", 0)
        assertTrue(singleDirectory.hasChapters)
        assertNull(singleDirectory.chapterItems.single().majorTitle)

        val multiVolume = singleVolume + ReaderContentItem("vol-2", "Volume 2", 1, false, null, 18, null)
        val multiDirectory = readerDirectory(multiVolume, "vol-1", 0)
        assertTrue(multiDirectory.hasChapters)
        assertEquals("Volume 1", multiDirectory.chapterItems.single().majorTitle)
    }
}
