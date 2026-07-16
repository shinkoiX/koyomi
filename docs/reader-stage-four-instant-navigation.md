# Reader Stage 4 Instant Navigation

Stage 4 keeps every route module eagerly loaded and moves route latency into a bounded startup warmup. This intentionally favors a longer first load over JavaScript chunk loading during later navigation.

## Eager Route Policy

`AppRoutes` continues to import every route synchronously. Text and manga reader modules are also part of the initial application bundle, so route changes never wait for a dynamic import or render a `Suspense` fallback.

The production entry is 838.19 kB minified and 232.16 kB gzip. The Vite large-chunk warning is an accepted product tradeoff for instant route module availability.

## Startup Warmup

After authentication and before the catalog shell is displayed, the application warms:

- home catalog data;
- the first library and favorite pages;
- settings shelf cards;
- the first ten shelf catalogs with four-request concurrency;
- the current reading book detail, chapter list, reader settings, progress, and initial reader payload;
- the requested book, reader, shelf, or collection when the application starts on a deep URL.

Warmup failures remain isolated. Successful entries stay available, while the owning route keeps its existing error and retry behavior.

## Route Data Lifecycle

The shared route cache now provides:

- a 120-entry least-recently-used limit;
- a five-minute fresh period;
- a thirty-minute stale-while-revalidate period;
- concurrent request deduplication;
- namespace invalidation;
- hit, miss, stale hit, write, eviction, request, and deduplication metrics.

Stale route data remains visible while a background request refreshes it. Reader settings and reading progress use the same behavior, so opening a reader after a long-running session does not wait for settings refresh.

Catalog mutations invalidate catalog projections without discarding warmed reader settings or progress. Source-changing operations such as scans and book deletion additionally clear the transient reader payload cache.

## Navigation Intent and Reader Warmup

Book, shelf, collection, and search result controls prefetch their destination on pointer entry, keyboard focus, or touch start.

Opening a book detail starts a four-entry, ten-minute reader payload warmup:

- text books warm the default chapter and the saved progress chapter;
- manga books resolve effective global, shelf, and book appearance settings before warming the matching volume and page layout;
- reader cache settings and reading progress are warmed alongside the payload.

The active reader consumes these warmed payloads through the existing bounded Stage 3 caches and request cancellation paths.

## Return State

The application retains:

- scroll offsets for the forty most recently used route keys;
- incremental visible item counts for the forty most recently used catalog views;
- every loaded paginated catalog page inside the bounded route cache.

Returning to a list restores its rendered height and scroll position before paint instead of resetting to the first page.

## Performance Gate

Run the dedicated route cache performance tests with:

```sh
npm run test:performance:cache
```

The Stage 4 reference run on Node.js v24.18.0 measured:

| Scenario | Operations | Time | Route loaders |
| --- | ---: | ---: | ---: |
| Synchronous warmed reads | 50,000 | 4.79 ms | 0 |
| Asynchronous warmed loads | 10,000 | 7.76 ms | 0 |

Both tests enforce a one-second upper budget to catch accidental non-linear cache behavior while remaining stable across slower development machines.

## Verification

| Suite | Passed | Todo | Failed |
| --- | ---: | ---: | ---: |
| Client | 79 | 0 | 0 |
| Server | 87 | 0 | 0 |

`npm run build` completed for the Vite client and TypeScript server. The reader archive benchmark preserved all Stage 2 budgets: EPUB `1/0/0` and manga `1/0/0`.
