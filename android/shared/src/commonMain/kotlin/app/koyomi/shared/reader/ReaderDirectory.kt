package app.koyomi.shared.reader

data class ReaderDirectory(
    val items: List<ReaderContentItem>,
    val selectedId: String,
    val targets: Map<String, ReaderEntry>,
)

fun readerDirectory(
    contents: List<ReaderContentItem>,
    currentContentId: String,
    index: Int,
    entries: List<ReaderEntry> = emptyList(),
): ReaderDirectory {
    val items = mutableListOf<ReaderContentItem>()
    val targets = mutableMapOf<String, ReaderEntry>()
    var selected = currentContentId
    fun addEntry(entry: ReaderEntry, group: String?) {
        val id = "navigation-" + items.size
        if (entry.chapterId == currentContentId && entry.index <= index) selected = id
        items.add(ReaderContentItem(id, entry.title, items.size, false, group, null, null))
        targets[id] = entry
    }
    if (entries.isNotEmpty()) {
        entries.forEach { addEntry(it, null) }
    } else {
        contents.forEach { volume ->
            if (volume.entries.isEmpty()) items.add(volume.copy(order = items.size))
            else volume.entries.forEach { addEntry(it, volume.title) }
        }
    }
    return ReaderDirectory(items, selected, targets)
}
