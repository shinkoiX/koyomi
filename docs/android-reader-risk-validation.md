# Android Reader Risk Validation

Milestone 2 validates the reader architecture before backend, database, and
download work make changes expensive. It is a local lab, not the production
publication pipeline.

The risk fixtures now live only in the `internal` build through
`ReaderLabActivity`; production reader HTML and settings never contain stress
content or validation controls. Launch the fixtures with:

```sh
adb shell am start -n app.koyomi.android.internal/app.koyomi.android.ReaderLabActivity
adb shell am start -n app.koyomi.android.internal/app.koyomi.android.ReaderLabActivity --es reader manga
```

## Validated boundary

### EPUB

- A `WebViewAssetLoader` HTTPS origin serves bundled reader resources.
- File and content URL access, mixed content, network loads, DOM storage,
  database storage, and additional windows are disabled.
- The native bridge accepts messages only from the local asset origin and main
  frame. It exchanges typed ready, progress, selection, blocked-navigation, and
  renderer-failure events.
- Horizontal/vertical writing and scroll/page-turn behavior form four working
  layout combinations.
- Native previous/next controls and touch scrolling update reader progress.
- Native long-press selection remains available; the bridge reports selected
  text and page boundaries. A deterministic cross-page selection fixture
  exercises selection spanning layout pages.

### Manga

- Compose owns rendering and interaction; no WebView is used.
- Scroll and page-turn modes support adaptive, original, single-page, and
  double-page layouts.
- Right-to-left and left-to-right ordering affect both spread composition and
  page-turn gestures.
- The cover can remain a single spread or join the first double-page spread.
- Pinch zoom and pan are implemented with Compose transform gestures. Accessible
  zoom controls provide the same scale range for deterministic verification.
- Tap zones and horizontal swipes turn pages without firing while zoomed.

## Validation matrix

| Area | Fixture | Result |
| --- | --- | --- |
| EPUB horizontal scroll | 72 local paragraphs | Passed; 13 phone pages, 6 tablet-window pages |
| EPUB horizontal page turn | 72 local paragraphs | Passed; native controls advance pages |
| EPUB vertical scroll | 72 local paragraphs | Passed; right-to-left column origin and progress verified |
| EPUB vertical page turn | 72 local paragraphs | Passed; title starts at the right edge and advances left |
| EPUB cross-page selection | Start-to-end deterministic range | Passed; bridge reported pages 1–12 |
| EPUB resource isolation | External navigation fixture | Passed; request stayed in the reader and emitted a blocked event |
| EPUB large layout | 2,000 local paragraphs | Passed; 312 vertical phone pages without renderer failure |
| Manga direction | RTL and LTR double spreads | Passed; page order and tap zones reverse correctly |
| Manga navigation | Tap, swipe, scroll | Passed |
| Manga zoom/pan | 100–400% scale | Passed at 150%; pan did not trigger a page turn |
| Manga adaptive layout | Portrait and landscape | Passed; single pages reflow to cover-aware double spreads |
| Manga large layout | 500 synthetic local pages | Passed; single and 251 cover-aware double spreads |

The APK was installed and exercised on an Android 36 emulator using phone
portrait, phone landscape, and 1600×2560 tablet-sized windows.

## Illustration and pagination regression checks

Run `npm run test:android-reader:browser` from the repository root. It serves the
bundled Android reader assets from a temporary local test server in headless Chromium.
Screenshots are written to `build/android-reader-regressions/`.

To run the same checks in an Android WebView, build and launch the internal
`ReaderLabActivity` above, forward its WebView DevTools socket with ADB, and set
`ANDROID_READER_DEBUG_URL` to the page's `webSocketDebuggerUrl` from the forwarded
`/json/list` endpoint. This test replaces the lab's bridge with an event collector;
run it only in the internal lab, then close the activity when finished.

The checks cover tall illustrations with and without explicit dimensions, nested
image markup, and aspect ratio preservation in horizontal and vertical page-turn
layouts. Chromium also exercises a landscape viewport with custom margins and
delayed image responses, including reopening on the text page after an illustration.

Images without dimensions previously resolved `max-height: 100%` against an
auto-height wrapper and overflowed the page. Their height limit now uses the
viewport height minus the configured top and bottom page margins.

An image-only EPUB heading must also use the illustration pagination path. Treating
it as a text heading measured an unloaded image at zero height, packed the chapter
opening onto that page, and clipped the opening after the image loaded. It also
restored the saved opening paragraph onto the illustration page on a later launch.
Image-only headings now reserve fitted image dimensions before pagination, and
their empty anchor spans stay out of the layout so they cannot add a blank line
above a full-height image. The saved-position lookup remains unchanged.

This was also reproduced on a physical phone in the debug app: a cold reopen
changed the chapter from 40 pages to 39 and hid the opening text below the image.
After the fix, three consecutive illustration → text → close → reopen cycles
kept 40 pages, showed the correct opening, and resumed on the second page.

## Deferred work

- Reading real EPUB/CBZ files and serving unpacked publication resources.
- Image decoding, prefetch, cache budgets, and corrupt-publication behavior.
- Persistent reader settings and progress.
- Server revision selection, downloads, offline storage, and synchronization.
- Physical-device release-gate coverage, accessibility audit, and screenshot
  regression automation.
