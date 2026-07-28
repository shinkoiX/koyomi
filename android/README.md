# Koyomi Android

This directory contains the first three native Android milestones. The
`0.3.0-internal` Connected Alpha connects to an existing Koyomi server, signs
in, synchronizes the catalog into SQLDelight, browses and searches that local
projection offline, and opens the server's latest EPUB or manga revision while
online.

The approved product direction, offline model, synchronization boundaries, and implementation milestones are documented in [`docs/android-app-plan.md`](../docs/android-app-plan.md).

## Toolchain

- JDK 17
- Android SDK 36
- Android Gradle Plugin 9.3
- Kotlin 2.3

Set the Android SDK location through `ANDROID_HOME` or an untracked `local.properties` file:

```properties
sdk.dir=/path/to/android-sdk
```

## Build

From this directory, run:

```shell
./gradlew :shared:testAndroidHostTest testDebugUnitTest lintInternal assembleInternal
```

The signed internal APK is written to:

```text
app/build/outputs/apk/internal/app-internal.apk
```

The internal variant uses the standard Android debug certificate and is intended
only for development and milestone review. Release signing is deliberately not
stored in the repository.

## Structure

The client follows the same feature-first MVVM boundaries as the Web client:

```text
android/
  app/
  core/
    designsystem/
  feature/
    home/
    catalog/
    reader/
    settings/
  shared/
```

Current modules:

- `app`: Android application entry point, platform security, and composition root.
- `core:designsystem`: generated semantic tokens and the Compose theme.
- `feature:home`: home UI state, fixtures, and screen sections.
- `feature:catalog`: library, favorites, search, and book-detail baselines.
- `feature:reader`: restricted EPUB WebView and native Compose manga reader.
- `feature:settings`: device, reading, sync, and connection setting baselines.
- `shared`: Kotlin Multiplatform DTO, Ktor, SQLDelight, catalog projection,
  synchronization, navigation, and reader domain foundations.

The app asks for one explicit server address and never scans the local network.
HTTP and self-signed HTTPS are available after a first-use warning for trusted
household servers. Local-password sessions and one-time browser OIDC exchange
are supported. Credentials stay in Android Keystore-backed storage.

Durable publication downloads, offline reading, pending mutations, incremental
cursors, tombstones, epochs, and background synchronization remain milestone 4
work.

Reader boundary:

- Compose owns the app shell, catalog, settings, book detail, and manga reader.
- The EPUB reader keeps its HTML/CSS renderer inside a local, restricted
  WebView so pagination, ruby text, vertical writing, and inline EPUB content
  remain consistent with the Web client.
- Navigation, progress, settings, and selection state remain native and are exchanged through a narrow reader bridge.

The milestone validation matrix is recorded in
[`docs/android-reader-risk-validation.md`](../docs/android-reader-risk-validation.md).
Connected Alpha boundaries are recorded in
[`docs/android-connected-alpha.md`](../docs/android-connected-alpha.md).

Before adding or changing visual constants in Android, update `design/tokens.json` and run `npm run design:generate` from the repository root.
