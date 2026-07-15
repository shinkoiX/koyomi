# Reader Stage 2 Archive I/O

Stage 2 removes repeated whole-archive reads from normal EPUB and manga reading paths and turns the Stage 0 archive counts into enforced benchmark budgets.

## Shared Reader Archive Cache

EPUB and CBZ reader services share a bounded ZIP archive cache. Entries are keyed by the book file id, content fingerprint, modification time, and file size, so a changed source cannot reuse the previous archive.

The cache:

- deduplicates concurrent loads of the same archive revision;
- evicts least-recently-used entries above 16 archives or 128 MiB of source files;
- removes an older cached revision when a new revision of the same book file loads;
- excludes scanning work, so bulk library scans do not displace actively read books.

Unit tests cover concurrent load deduplication, revision invalidation, entry limits, byte limits, and LRU eviction.

## EPUB Resources

Chapter parsing and embedded resource reads now use the same cached ZIP instance. Generated image URLs include the source revision in the `v` query parameter.

The resource route uses private browser caching. A request whose `v` value matches the active file revision receives `private, max-age=31536000, immutable`; an absent or stale version receives `private, no-cache`. This avoids both repeated server archive reads and stale browser images without exposing authenticated book resources through shared caches.

## Manga Page Counts

Manga scanning records each CBZ source page count in `book_files.page_count`. Existing databases add the column with a zero default. A subsequent shelf scan detects a zero count, rescans that volume, and fills the index.

Opening a manga series now reads only the selected CBZ. Other volumes use their stored source counts for original layout. Transformed layouts use a matching cached layout manifest when one exists; otherwise their count remains unknown until that volume is opened and its layout is generated. Page rendering reuses the selected archive, while already rendered WebP pages continue to bypass the archive entirely.

## Enforced Archive Budgets

`npm run bench:reader` fails if any deterministic archive-read budget regresses:

| Operation | Maximum archive reads |
| --- | ---: |
| EPUB cold open | 1 |
| Cached EPUB chapter switch | 0 |
| Read 12 EPUB resources | 0 |
| Open a 20-volume manga series | 1 |
| Render its first manga page | 0 |
| Read the cached manga page | 0 |

The reference Stage 2 run on Node.js v24.18.0 met all budgets. It measured 67.38 ms for EPUB cold open, 14.76 ms for 12 EPUB resources, 2.18 ms for the 20-volume manga open, and 3.19 ms for the first page render. Timing and heap values remain observational; the archive-read counts are the regression gate.
