package app.koyomi.shared.reader

data class ReaderDirectory(
    val items: List<ReaderContentItem>,
    val selectedId: String,
    val targets: Map<String, ReaderEntry>,
    val chapterItems: List<ReaderContentItem> = emptyList(),
    val hasChapters: Boolean = chapterItems.isNotEmpty(),
)

enum class ReaderTocTab {
    Contents,
    Volumes,
}

data class ReaderTocSections(
    val hasToc: Boolean,
    val hasVolumes: Boolean,
    val hasTabs: Boolean,
    val defaultTab: ReaderTocTab,
    val displayItems: List<ReaderContentItem>,
)

fun resolveReaderTocSections(
    items: List<ReaderContentItem>,
    hasExplicitToc: Boolean,
    volumes: List<ReaderSeriesVolumeItem>,
): ReaderTocSections {
    val hasToc = hasExplicitToc && items.isNotEmpty()
    val hasVolumes = volumes.size > 1
    val hasTabs = hasToc && hasVolumes
    val defaultTab = when {
        hasToc -> ReaderTocTab.Contents
        hasVolumes -> ReaderTocTab.Volumes
        else -> ReaderTocTab.Contents
    }
    val displayItems = when {
        hasToc -> items
        hasVolumes -> emptyList()
        else -> items
    }
    return ReaderTocSections(
        hasToc = hasToc,
        hasVolumes = hasVolumes,
        hasTabs = hasTabs,
        defaultTab = defaultTab,
        displayItems = displayItems,
    )
}

fun readerDirectory(
    contents: List<ReaderContentItem>,
    currentContentId: String,
    index: Int,
    entries: List<ReaderEntry> = emptyList(),
): ReaderDirectory {
    val items = mutableListOf<ReaderContentItem>()
    val chapterItems = mutableListOf<ReaderContentItem>()
    val targets = mutableMapOf<String, ReaderEntry>()
    var selected = currentContentId
    val includeVolumeGroup = contents.size > 1
    fun addEntry(entry: ReaderEntry, group: String?, chapterGroup: String?) {
        val id = "navigation-" + items.size
        if (entry.chapterId == currentContentId && entry.index <= index) selected = id
        items.add(ReaderContentItem(id, entry.title, items.size, false, group, null, null))
        chapterItems.add(ReaderContentItem(id, entry.title, chapterItems.size, false, chapterGroup, null, null))
        targets[id] = entry
    }
    if (entries.isNotEmpty()) {
        entries.forEach { addEntry(it, null, null) }
    } else {
        contents.forEach { volume ->
            if (volume.entries.isEmpty()) items.add(volume.copy(order = items.size))
            else volume.entries.forEach {
                addEntry(it, volume.title, volume.title.takeIf { includeVolumeGroup })
            }
        }
    }
    return ReaderDirectory(
        items = items,
        selectedId = selected,
        targets = targets,
        chapterItems = chapterItems,
        hasChapters = chapterItems.isNotEmpty(),
    )
}
