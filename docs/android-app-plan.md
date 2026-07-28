# Koyomi Android App Plan

## Product Direction

Koyomi Android is a reading-first native client that complements the existing Web Management Client.

The first stable release focuses on discovering, downloading, and reading books; reliable offline use; and synchronized personal reading state. Shelf administration, source-file operations, metadata maintenance, plugin configuration, tracking configuration, and other complex management workflows remain primarily on the Web.

One Koyomi server instance represents one reader and may be used by multiple devices. The first Android UI exposes one active server and authenticated session at a time, while local identity and storage remain isolated by server instance.

## Platform Direction

- Android UI uses Jetpack Compose.
- Shared domain, network, persistence, and synchronization logic use Kotlin Multiplatform.
- A future iOS client will use SwiftUI over the shared core; iOS delivery is not part of this plan.
- The existing TypeScript server remains authoritative and is extended with mobile synchronization capabilities rather than rewritten.
- Android, the shared core, the Web client, and the server remain in this repository.

The Android client preserves Koyomi's design tokens, hierarchy, cover geometry, and recognizable layouts while following native Android behavior for navigation, system surfaces, accessibility, keyboards, gestures, files, and background work.

## First-Release Scope

### Included

- Local-password and browser-based OIDC authentication.
- Explicit server-address configuration.
- Home, library, favorites, collections, search, book detail, and lightweight server notifications.
- Complete offline catalog metadata and offline metadata search.
- Explicit EPUB book and manga-volume downloads.
- Durable background downloads that survive process loss, connectivity interruption, and device restart.
- Full EPUB reading in horizontal and vertical writing, with scrolling and page-turn modes.
- EPUB table of contents, appearance controls, progress restoration, cross-page text selection, and configured selection actions.
- Full manga reading modes, layouts, directions, zoom, image actions, preloading, volume transitions, and per-volume progress.
- Offline changes to personal reading state.
- Reliable synchronization between Web, phones, and tablets.
- Phone and tablet windows in portrait and landscape.
- Signed APK distribution while remaining compatible with Google Play constraints.

### Excluded

- Replacing the Web Management Client.
- Multiple independent readers inside one server instance.
- Multiple saved server profiles in the first UI.
- Local EPUB or manga import outside the server library.
- Local-network server discovery.
- Firebase or another cloud push dependency.
- Third-party analytics or automatic crash reporting.
- Application-level encryption of EPUB, manga, or the local database.
- Offline shelf, upload, metadata, plugin, tracking, translation-provider, or other server-administration mutations.
- EPUB full-text search and manga OCR.

## Offline Model

The product distinguishes three forms of local data:

- **Library Cache**: replaceable catalog metadata, covers, and reading-state projections used for offline browsing.
- **Offline Copy**: a complete EPUB book or manga volume explicitly kept for offline reading.
- **Pending Mutation**: a personal reading-state operation written locally and waiting for server acknowledgement.

The local SQLDelight database is the only data source observed by client UI. Network work updates the database; screens do not switch between direct API responses and cached models.

Complete searchable catalog metadata synchronizes locally. Visible, recent, and favorite cover thumbnails load first, while remaining covers prefetch opportunistically and remain reclaimable. Missing offline covers use Koyomi defaults.

Ordinary cache cleanup cannot remove an offline copy. An offline copy ends only when the reader removes it, a newer revision replaces it, the server content is deleted, or the server configuration is explicitly removed.

## Content Versions

When connected, opening a book always enters the server's latest content revision.

- Updates smaller than 10 MB download silently on ordinary Wi-Fi or mobile networks, subject to system data-saving restrictions.
- Larger updates disclose their size and ask whether to update the offline copy.
- Declining a large download does not block online access to the latest revision.
- When offline, the reader opens the newest revision already present on the device.
- Old and current revisions keep separate reading positions.
- Old-revision positions remain device-local and are never uploaded.
- A new offline copy replaces the previous copy only after successful download and verification.

EPUB content downloads as a whole-book unit. Manga content downloads and updates by volume; bulk actions compose multiple independent volume tasks.

## Synchronization Model

The existing business APIs remain available to the Web client. The server gains a dedicated synchronization boundary for:

- Initial snapshots.
- Durable change cursors.
- Batched pending mutations.
- Mutation acknowledgement and deduplication.
- Content tombstones.
- Synchronization epochs.
- Client/server protocol and capability negotiation.

Transient SSE events are invalidation hints, not a durable change log. Synchronization also runs at startup, foreground return, network recovery, manual refresh, and through platform background work.

No cloud push service is required. Background server changes are eventually synchronized rather than promised as real-time device notifications.

### Offline-Mutable State

- Reading position.
- Favorite state.
- Book completion.
- Manga-volume completion.
- Reader appearance and interaction preferences.

Catalog data is server-owned. Storage, cache, download, connection, and offline-copy settings are device-owned. Secrets and administrative settings remain server-owned.

### Conflict Policy

- Personal reading-state operations use last-write-wins ordering by device-recorded operation time.
- Equal times use a deterministic operation-ID tie-breaker.
- The server rejects operations unreasonably far ahead of server time.
- The system does not compensate for a device clock set into the past.
- Content deletion is terminal and invalidates non-terminal operations.
- Deleted entity IDs are not reused.
- Compacting old tombstones advances the synchronization epoch and forces stale clients to obtain a fresh snapshot.
- Only the server's current content revision accepts synchronized reading positions.

## Reader Architecture

### EPUB

Jetpack Compose owns navigation, gestures, overlays, table of contents, settings, progress, selection actions, translation dialogs, and fullscreen behavior.

A restricted local WebView acts only as the EPUB XHTML/CSS layout engine for ruby text, vertical writing, line-breaking behavior, inline images, and publication styles. It communicates through a narrow typed bridge and does not own application state.

### Manga

The manga reader is native Compose. Shared domain logic describes pages, spreads, reading direction, completion, preloading intent, and progress, while Android owns gesture recognition, image decoding, background work, and rendering.

## Shared and Platform Boundaries

The shared core owns:

- Domain models and use cases.
- API DTOs, mapping, and capability contracts.
- Ktor Client networking and serialization.
- SQLDelight schema, queries, migrations, and transactions.
- Catalog projection and offline search.
- Pending mutations, cursors, tombstones, and synchronization state.
- Download records and orchestration state.
- Conflict resolution.

Android owns:

- Compose UI and Android view models.
- Navigation and lifecycle.
- WorkManager scheduling.
- Durable file transfer execution.
- App-private file storage and system document integration.
- Keystore-backed credential protection.
- Connectivity and metered-network observation.
- WebView and EPUB resource serving.
- System notifications, browser authentication, and deep links.

The shared core must not depend on Android `Context`, `Uri`, WorkManager, WebView, or Activity APIs.

## Connection and Authentication

- Readers enter a server address explicitly; the product does not scan the local network.
- Household servers may use local-network HTTP or a self-signed HTTPS certificate after a first-use security warning.
- Publicly trusted HTTPS remains supported normally.
- The precise certificate trust and renewal interaction is deferred to implementation.
- Local login uses the existing authentication model.
- OIDC runs in the system browser and returns through a native callback and one-time server exchange.
- Session expiry pauses online work but does not block cached browsing or offline reading.
- Logout clears credentials and locks retained server data.
- Reauthentication to the same server restores retained offline copies and pending mutations.
- Removing a server deletes its cache, pending mutations, credentials, and offline copies.

## Privacy and Security

- Credentials and sensitive connection material use Android Keystore-backed storage.
- Catalog data and reading content rely on the application sandbox and device storage encryption.
- No third-party telemetry ships by default.
- Local diagnostics exclude reading content, selected text, credentials, and server addresses.
- Readers may explicitly export a redacted diagnostic bundle.
- External translation, ChatGPT, and plugin-provider calls always pass through the Koyomi server; provider secrets never move to the client.

## Implementation Order

### Milestone 1: UI Baseline — Complete

- Establish the Android/KMP build structure.
- Wrap generated Koyomi design tokens in the Compose design system.
- Build reusable primitives and main-screen static previews.
- Validate phone, landscape, and tablet layout behavior.
- Produce the first signed internal APK.

Completed on July 28, 2026. The baseline includes navigable static Home, Library,
Favorites, Search, Book Detail, and Settings screens; shared application chrome,
cover artwork, catalog cards, settings rows, and responsive navigation; an
Android-targeted KMP shared module ready for later platform targets; and an
internally signed `0.1.0-internal` APK. Phone portrait, short-height landscape,
and large tablet windows were exercised on an Android 36 emulator. Backend,
persistence, downloads, and reader engines remain outside this milestone.

### Milestone 2: Reader Risk Validation — Complete

- Prove EPUB horizontal and vertical scrolling and pagination.
- Prove EPUB resource isolation and the typed reader bridge.
- Prove touch and cross-page text selection.
- Prove manga spread layout, direction, zoom, and page-turn interaction.
- Validate large local publications on representative devices.

Completed on July 28, 2026. The `0.2.0-internal` build adds an isolated local
EPUB renderer with all four direction/mode combinations, an origin-scoped typed
bridge, touch and cross-page selection, and a native Compose manga reader with
scroll/page-turn modes, adaptive/original/single/double layouts, both reading
directions, cover pairing, zoom, pan, and tap/swipe navigation. Synthetic local
fixtures exercise 2,000 EPUB paragraphs and 500 manga pages. Phone portrait,
landscape, and tablet-sized windows were exercised on Android 36. See
[`android-reader-risk-validation.md`](android-reader-risk-validation.md) for
the validation boundary and results. Real publication ingestion, persistence,
downloads, and backend integration remain in later milestones.

### Milestone 3: Connected Alpha — Complete

- Implement explicit server setup, compatibility negotiation, local login, and OIDC.
- Add Ktor DTOs and API contract fixtures.
- Add SQLDelight catalog projection and offline search.
- Synchronize into the local database.
- Connect Home, Library, Favorites, Search, Book Detail, and online latest-revision reading.

Completed on July 28, 2026. The `0.3.0-internal` build adds explicit server
configuration with a first-use household-network warning, protocol/capability
negotiation, local-password and browser OIDC authentication, Keystore-backed
Bearer sessions, Ktor contract DTOs and fixtures, a SQLDelight catalog
projection, SQL-backed offline metadata search, and catalog snapshot refresh.
Home, Library, Favorites, Search, and Book Detail observe the local projection
only. Opening an EPUB or manga while connected resolves and displays the
server's current `contentRevision`; those transient online bytes are not an
offline copy. See [`android-connected-alpha.md`](android-connected-alpha.md)
for the delivered boundary and validation.

### Milestone 4: Offline and Sync Beta

- Implement durable EPUB and manga-volume downloads.
- Complete offline EPUB and manga reading.
- Add pending mutations and background submission.
- Add the dedicated server synchronization boundary.
- Add durable cursors, acknowledgements, tombstones, epochs, and clock checks.
- Complete multi-device reading-state and settings synchronization.
- Add background synchronization, local sync status, and failure recovery.

### Milestone 5: Release Candidate

- Finish reader interactions, settings, lightweight notification inbox, and native platform polish.
- Complete migration, process-loss, reboot, weak-network, session-expiry, and long-offline recovery tests.
- Complete visual, accessibility, performance, and client/server compatibility checks.
- Resolve all data-loss, offline-access, and synchronization correctness issues before stable release.

Each milestone produces an installable internal APK. Stable publication waits for the release quality gates.

## Release Quality Gates

- Shared domain, conflict, and synchronization unit tests.
- Client/server JSON and capability-contract tests.
- SQLDelight migration, tombstone, cursor, and synchronization-epoch tests.
- Compose navigation and critical interaction tests.
- Screenshot tests using the shared visual contract across phone, landscape, and tablet references.
- EPUB four-mode and manga-mode testing on physical devices.
- Airplane mode, weak network, process termination, reboot, session expiry, destructive logout, and long-offline recovery tests.
- Web, phone, and tablet alternating-reading end-to-end synchronization tests.
- Verification that no current reading position can be overwritten by an older content revision.
- Verification that ordinary cache cleanup cannot remove offline copies.

## Deferred Implementation Decisions

The plan intentionally does not yet choose:

- Minimum Android API.
- Exact dependency versions.
- Precise module and table counts.
- Synchronization endpoint paths and JSON field names.
- Allowed future clock-skew duration.
- Cache-size defaults.
- WorkManager constraint details.
- Animation curves and component-level visual refinements.
- Per-milestone calendar estimates.

These decisions should be made inside the milestone that first requires them.
