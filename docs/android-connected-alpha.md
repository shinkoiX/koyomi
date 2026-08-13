# Android Connected Alpha

Milestone 3 turns the Android UI and reader proofs into a connected,
cache-backed client without pulling milestone 4's durable offline and conflict
work forward.

## Delivered boundary

### Connection and authentication

- The reader enters one server address explicitly; there is no local-network
  discovery.
- Public HTTPS uses normal platform certificate verification.
- HTTP and self-signed HTTPS require a first-use warning and are retained for
  trusted household deployments.
- The public compatibility endpoint negotiates protocol version, capabilities,
  server time, and authentication mode before credentials are requested.
- Local-password login issues a mobile Bearer session through the existing
  authentication service and rate limiter.
- OIDC opens in an Android Auth Tab backed by the user's browser. The callback
  redirects only a five-minute, single-use exchange code to `koyomi://auth`;
  the Auth Tab returns that URI directly to the app, which exchanges the code
  for the session. The manifest deep link remains as a compatibility path for
  browsers without Auth Tab support.
- Android encrypts session tokens with an AES-GCM key stored in Android
  Keystore. Server addresses are excluded from diagnostics.
- Browser Cookie/CSRF behavior remains unchanged. Native Bearer requests are
  not ambient credentials and therefore do not require CSRF tokens.

### Shared core and local projection

- Ktor Client, kotlinx.serialization DTOs, protocol negotiation, catalog
  synchronization, and the SQLDelight schema live in the shared module.
- SQLDelight stores shelves, books, collections, home-section membership,
  reading summaries, favorite/completion projections, and the last snapshot
  time per server identity.
- A successful catalog refresh replaces one server's projection in a single
  transaction.
- Home, Library, Favorites, Search, and Book Detail observe only SQLDelight
  results. Network responses never become a second UI data source.
- Search executes against local title, author, and description columns and
  remains available without a server connection.
- Session expiry pauses refresh. A retained projection can still be opened
  explicitly in offline browsing mode.

### Online latest-revision reading

- EPUB open requests `/api/books/:bookId/reader`, records the returned
  `contentRevision`, and sends the server-sanitized chapter fragments into the
  restricted local WebView renderer.
- Manga open requests the single-page reader projection, records its
  `contentRevision`, and streams visible page bytes through authenticated Ktor
  requests into the native Compose reader.
- Reader data in this milestone is transient. It is deliberately not labeled
  or retained as an offline copy.

## Mobile server boundary

| Endpoint | Purpose |
| --- | --- |
| `GET /api/mobile/compatibility` | Public protocol, capability, time, and auth-mode negotiation |
| `POST /api/mobile/auth/login` | Rate-limited local login returning a mobile Bearer session |
| `GET /api/mobile/auth/oidc/complete` | Browser-cookie completion that creates a one-time app code |
| `POST /api/mobile/auth/oidc/exchange` | Single-use code exchange returning a mobile Bearer session |

Existing authenticated catalog, favorite, EPUB, manga, and resource routes are
reused. The dedicated durable synchronization API remains milestone 4 work.

## Validation

- API contract fixtures cover compatibility, catalog, and EPUB reader payloads.
- SQLDelight host tests create a real in-memory database, replace a catalog
  snapshot, verify current-reading and progress projection, and search offline
  description text.
- Server unit tests verify Bearer parsing and one-time/expiry semantics for OIDC
  exchange codes.
- Existing app navigation, catalog, home, EPUB bridge, reader layout, and manga
  interaction tests remain green.
- `./gradlew check :app:assembleInternal` validates Kotlin, SQL migrations,
  Android lint, all Android host/unit tests, and the signed
  `0.3.0-internal` APK.

## Deferred to milestone 4

- Durable EPUB and manga-volume downloads and revision verification.
- Complete offline reader resource serving.
- Pending favorite, completion, preference, and progress mutations.
- Incremental change cursors, acknowledgements, deduplication, tombstones,
  epochs, device-clock bounds, and background work.
- Cover prefetch budgets and complete authenticated EPUB inline-image proxying.
