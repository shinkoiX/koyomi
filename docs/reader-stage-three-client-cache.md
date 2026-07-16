# Reader Stage 3 Client Cache Lifecycle

Stage 3 bounds long-running reader memory, cancels stale client work, and adds deterministic regression coverage for cache and pagination behavior.

## Manga Payload Lifecycle

Manga reader payloads now use a three-entry least-recently-used cache. After a volume becomes active, the cache retains only the active volume and its immediate neighbors. A 100-volume navigation regression test verifies that the cache never grows beyond this window.

Concurrent payload reads still deduplicate by volume. Changing the active target, reader layout, book, or component lifetime aborts requests that are no longer useful instead of letting their response bodies continue in the background.

## Text and Image Lifecycle

Text chapter requests and batch preloads carry `AbortSignal` through the reader gateway. Each preload generation owns its in-flight chapter set, so cancelling an older generation cannot suppress work in the next generation.

Image warming also observes the generation signal and releases image elements when cancelled. Manga page image eviction has one shared release path that aborts pending downloads and revokes generated object URLs.

The existing configurable text and image byte budgets remain the primary memory limits. New long-session and eviction tests verify that:

- a 100-chapter text session retains only the configured chapter window;
- text entries farthest from the active chapter are removed first when the byte budget is exceeded;
- manga payload snapshots remain bounded to the current and adjacent volumes;
- adjacent manga image requests are capped even when the user configures an unbounded preload window;
- evicted manga image object URLs are revoked.

## Pagination and Interaction Regression Gate

Reader page-layout tests now distinguish layout inputs from paint-only appearance settings. Frame size, typography, margins, reading mode, or chapter content invalidate pagination; background and text color changes reuse the existing layout.

Cross-page selection geometry has independent tests for the stationary center zone and proportional edge auto-scroll. Route appearance restoration, navigation helpers, manga image request planning, and selection geometry were extracted from large hooks so the view models remain focused on orchestration.

## Verification

The Stage 3 verification run on Node.js v24.18.0 produced:

| Suite | Passed | Todo | Failed |
| --- | ---: | ---: | ---: |
| Client | 61 | 0 | 0 |
| Server | 87 | 0 | 0 |

`npm run build` completed for the Vite client and TypeScript server. The client build currently emits one 829.47 kB minified entry chunk, which is recorded as a code-splitting target for a later stage.

The Stage 2 archive benchmark also retained every deterministic budget:

| Operation | Archive reads |
| --- | ---: |
| EPUB cold open | 1 |
| Cached EPUB chapter switch | 0 |
| Read 12 EPUB resources | 0 |
| Open a 20-volume manga series | 1 |
| Render its first manga page | 0 |
| Read the cached manga page | 0 |
