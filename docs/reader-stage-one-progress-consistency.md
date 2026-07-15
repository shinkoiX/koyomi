# Reader Stage 1 Progress Consistency

Stage 1 makes reading progress revision-aware, recoverable when content changes, and ordered when saves overlap.

## Persistence Contract

Every `reading_progress` record stores the `contentRevision` that produced its chapter and position. Existing records are backfilled with the active book files' revision during database initialization so an upgrade preserves current progress.

The reader progress API only returns progress whose revision matches the active book files. Catalog projections apply the same rule and do not present stale positions as current reading activity.

A progress update for an outdated revision is rejected before any database write with HTTP `409 Conflict`:

```json
{
  "error": "The book content changed before this reading position was saved."
}
```

## Restore Contract

Text progress restoration has three explicit decisions:

- `wait` while the saved chapter is still loading;
- `apply` when the matching revision and chapter are active;
- `discard` when the content revision changed or the saved chapter no longer exists.

Discarding a restore releases the restoring state immediately. The server-selected fallback chapter remains active and normal progress saving resumes.

Manga initial volume selection uses the same revision-filtered progress query, so a removed or changed volume cannot be selected from stale progress.

## Save Contract

Text and manga readers share one save queue implementation. Each reader instance allows at most one progress request in flight. While that request is pending, newer positions replace the queued position; once the request settles, only the latest queued position is sent.

Save failures remain non-blocking and do not prevent a newer queued position from being attempted. Queue draining continues after navigation or component unmount because in-flight work does not depend on mounted UI state.

## Verification

The Stage 1 verification run produced:

| Suite | Passed | Todo | Failed |
| --- | ---: | ---: | ---: |
| Client | 38 | 0 | 0 |
| Server | 85 | 0 | 0 |

`npm run build` also completed for the Vite client and TypeScript server. The Stage 0 reader benchmark retained the same deterministic archive-read counts, confirming that progress consistency changes did not alter reader archive loading behavior.
