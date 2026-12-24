# Chapters, series and local metadata

Koyomi reads optional UTF-8 JSON companions during a shelf scan. Run a scan after adding, editing or removing a companion and once on existing shelves to index embedded EPUB navigation. The companion is separate from the book bytes and can travel with them. Only files in a managed shelf participate.

## Choose a location

| Source | Companion |
| --- | --- |
| One book or volume, such as `Book.epub` | `Book.epub.koyomi.json` beside the original, keeping its full extension |
| Folder of loose manga images named `Volume 1` | `Volume 1.koyomi.json` beside the folder |
| Group of volumes or related books | `koyomi.json` inside their common folder below the shelf root |

The folder file applies only to direct children. Web uploads accept a named companion alongside its source or after the source exists. Only matching book names and folder companions are eligible. Update a differing existing companion on disk and rescan. The uploader does not overwrite it.

## Supply only missing details

```json
{
  "version": 1,
  "metadata": {
    "author": "A. Writer, B. Artist",
    "language": "en",
    "subjects": ["Travel"]
  },
  "series": { "key": "lighthouse", "name": "The Lighthouse", "position": 3 }
}
```

All sections except `version` are optional. The available metadata fields are `title`, `author`, `description`, `language`, `publisher`, `publishedAt`, `isbn` and `subjects`. Use strings except for `subjects`, an array of strings. Explicit fields override the catalog presentation. The metadata editor retains the base values. Removing the companion restores the underlying data.

For individually cataloged novels, the scanner matches the containing folder against book titles and filenames, or recognizes repeated titles with volume numbers. It understands full-width digits and Roman numerals. Automatic groups stay within one shelf, source and directory. A directory of unrelated titles does not by itself establish a series.

To override a group, give related books the same series key within one shelf. Set a numeric position for reading order or use natural title order. A folder file can set a common series. File-specific declarations take priority over folder declarations. When neither is present, a matching local sequence takes priority over embedded EPUB series tags, which can be incomplete across editions.

## Volume labels

In the library, search and favorites, the volume number has its own line above the title. The series grid places a single-line book title above a second line with the volume number and any distinct subtitle (e.g. “Vol. 2.5 · Interlude”). Manga cards without a subtitle show the page count beside the number. Files named only by volume number use the series title. The horizontal strip on detail pages keeps just the number and any distinct subtitle. Unnumbered extras keep their names. Detail pages retain the full title.

Zero and half volumes are valid. For a novel, use `series.position` for an explicit number. For grouped manga, a volume entry can set `position` directly, for example `{"file":"Prelude.cbz","position":0.5,"title":"Prelude"}`. Numeric order applies to the volume grid, chapter navigation and completion actions. Existing book IDs and source file IDs are unchanged.

## Add a manga directory

For a grouped work, put shared metadata and named volume entries into `koyomi.json`. Match volume filenames exactly. A file-specific companion can supply a volume label, its own details and a replacement chapter list. Unlisted volumes keep their native navigation.

```json
{
  "version": 1,
  "metadata": { "title": "The Lighthouse" },
  "volumes": [
    {
      "file": "Vol 01.cbz",
      "title": "Volume 1",
      "chapters": [
        { "title": "The Crossing", "start": { "page": 5 } },
        { "title": "Lightkeeper", "start": { "page": 37 } }
      ]
    },
    {
      "file": "Vol 02.epub",
      "chapters": [
        { "title": "Return", "start": { "href": "Text/story.xhtml" } }
      ]
    }
  ]
}
```

For a single source put `chapters` directly on the companion. Omit the list to keep embedded navigation. A supplied list replaces the displayed directory. Reading can still reach the cover, front matter, extras and intervening pages. Order starts strictly by reading position and use one entry per target. The companion size limit is 1 MiB.

| Format | Start | Unit |
| --- | --- | --- |
| Manga archives (ZIP, RAR, 7z and comic variants), image folders, PDF, manga EPUB | `{"page":5}` | One-based source page including the cover. Optional `"side":"left"` or `"right"` selects a physical half of a split image. |
| EPUB, manga or novel | `{"href":"Text/story.xhtml#scene"}` | Archive-root path with an optional fragment. Choose a target in the reading order. |
| TXT | `{"line":42}` | One-based nonblank target line. Count blank lines when numbering the decoded source. |
| MOBI and AZW3 | `{"spine":2,"paragraph":3}` | One-based spine position and paragraph within that part. |

The reader uses [EPUB NAV and NCX](../server/epub/epubTocParser.ts) for fixed-layout manga and maps links to images during [spine traversal](../server/manga/sources/epubMangaSource.ts). Printed page labels and the number of screens in a layout can differ from source pages. Check numeric positions again after replacing a file with a different edition.

## Detail and reading state

- Shelves and the library show a multi-volume manga as a series card. Its count is the number of active volumes. Open the card to browse the full cover grid in reading order, then select a volume to see its chapters. Single-volume titles open directly.
- A direct link to a manga book starts at the last-read volume, or the first available volume. Both novels and manga show the series in reading order, with the current cover highlighted and scrolled into view. Long-press a manga volume for its actions. Browsing alone does not write progress.
- Bulk read and unread actions include the selected volume and all preceding volumes. The menu shows a range for consecutive volume numbers and a count for gaps or special editions.
- Scanning a novel saves its native chapter IDs, titles and order in SQLite, keyed by file ID and content fingerprint. The detail page uses this index with the current companion navigation. Existing files without an index get one on their next scan or first chapter request. The reader loads the full document and stylesheet when opened.
- After the last page of a book, advancing again offers the next available book in series order. In scroll mode, use the Next Book button or pull past the end of the final text chapter. Crossing a manga volume boundary in either direction asks for confirmation. Selecting a volume or chapter directly from the contents still jumps immediately. The end of the series never wraps.
- The prompt may prepare one target chapter or manga volume manifest. Confirmation checks the target and waits for the current book’s final progress to save before switching. A partially read book resumes its own position. A completed book starts over only if confirmed.
- A missing directory leaves the reading action available. The series strip follows the directory when present and the reading actions otherwise. Empty sections are hidden.
- Reader positions retain their original content IDs, source pages or paragraphs and offsets. Navigation targets live separately from [content revisions](../server/books/bookContentRevision.ts). A companion change does not invalidate page images, replace the book or reset progress. Failed imports surface in the scan result. An invalid file-level update retains the last valid index for the same content.
