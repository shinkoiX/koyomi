# Koyomi Android

This directory contains the UI Baseline and Reader Risk Validation milestones
for the native Android client. The navigable Compose screens and reader labs
currently use local fixtures and do not connect to the backend.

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

- `app`: Android application entry point and composition root.
- `core:designsystem`: generated semantic tokens and the Compose theme.
- `feature:home`: home UI state, fixtures, and screen sections.
- `feature:catalog`: library, favorites, search, and book-detail baselines.
- `feature:reader`: restricted EPUB WebView and native Compose manga reader.
- `feature:settings`: device, reading, sync, and connection setting baselines.
- `shared`: Kotlin Multiplatform navigation, reader layout, and domain foundations.

Responsive validation covers phone portrait, short-height landscape, and tablet
windows. In the APK, primary navigation, local UI state, EPUB layout modes, and
manga reader interactions are functional. Network, database, real-publication
ingestion, persistence, and downloads remain intentionally outside this
milestone.

Reader boundary:

- Compose owns the app shell, catalog, settings, book detail, and manga reader.
- The EPUB reader keeps its HTML/CSS renderer inside a local, restricted
  WebView so pagination, ruby text, vertical writing, and inline EPUB content
  remain consistent with the Web client.
- Navigation, progress, settings, and selection state remain native and are exchanged through a narrow reader bridge.

The milestone validation matrix is recorded in
[`docs/android-reader-risk-validation.md`](../docs/android-reader-risk-validation.md).

Before adding or changing visual constants in Android, update `design/tokens.json` and run `npm run design:generate` from the repository root.
