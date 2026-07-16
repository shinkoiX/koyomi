# Reader Stage 5 Main-Thread Rendering

Stage 5 preserves the Stage 4 eager-route policy while removing visual route delay, bounding browser main-thread work, and adding a production-build Chrome regression test.

## Instant Route Presentation

Catalog, shelf, book detail, home, favorite, and settings pages no longer start at zero opacity or wait through a page-level entrance transition. Their content is visible as soon as React commits the already-warmed route.

Local interaction animation remains available for the first twelve catalog cards, menus, dialogs, drawers, and reader page turns. Catalog item animation delay is bounded below one quarter second and later items do not create motion components.

## Long Catalog Rendering

Catalog grid items use `content-visibility: auto` with an intrinsic block size. Browsers can skip layout and paint for offscreen books, collections, and shelves while retaining the full DOM height needed by route scroll restoration.

Manga scroll pages use the same browser primitive with a reader-specific intrinsic height. This avoids painting every page in a long volume while keeping native scrolling and progress tracking intact.

## Reader Pagination Scheduling

Text pagination now uses browser scheduling instead of repeated zero-delay timers:

| Work | Scheduler | Per-frame budget |
| --- | --- | ---: |
| Active chapter | Animation frame | 7 ms |
| Progress restoration | Animation frame | 10 ms |
| Adjacent chapter preload | Idle callback, animation-frame fallback | 4 ms |

Only one requested page is generated synchronously. Remaining pagination is chunked across frames, and cache trimming or component disposal cancels stale scheduled work. Adjacent chapter layouts are demoted to idle priority so they cannot compete with the active reader.

## Image Decode Priority

Visible catalog and home covers use eager loading and high fetch priority for the first-screen window. Covers stay behind their placeholder until `decode()` completes, preventing partially decoded image flashes.

Background cover warming:

- retains decoded images in a bounded 160-entry cache;
- limits concurrent decoding to three images;
- allows critical first-screen work to move ahead of queued background images.

Text-reader illustration warming is limited to two chapters at a time and completes image decoding before retaining an entry. Manga page downloads remain limited to two, active pages can preempt distant loads, and page-turn surfaces assign high priority only to the visible page.

## Production Browser Performance Gate

Run all performance regressions with:

```sh
npm run test:performance
```

The browser portion builds the eager client, creates an isolated 180-book data fixture, starts the production Express application, authenticates a temporary benchmark session, and drives headless Chrome through the DevTools protocol.

The warmed Home-to-Library transition must satisfy:

- no route API requests;
- no main-thread long tasks;
- at least thirty rendered catalog items;
- no more than twelve animated catalog items;
- `content-visibility: auto` on catalog items;
- route content painted within 200 ms.

Repeated reference runs completed in 39.1–65.9 ms with zero API requests and zero long tasks.

`KOYOMI_DATA_DIRECTORY` provides the isolated data boundary used by the benchmark and can also be used by production deployments that store application data outside the working directory.

## Verification

Stage 5 keeps route modules eager and accepts the resulting single client entry chunk. The browser test is intentionally run against the production build rather than the Vite development server.
