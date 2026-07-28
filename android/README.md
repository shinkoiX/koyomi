# Koyomi Android

This directory contains the completed UI Baseline milestone for the native Android client. The navigable Compose screens currently use local fixtures and do not connect to the backend.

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
    model/
    network/
  feature/
    auth/
    home/
    library/
    book/
    settings/
    reader/
  shared/
```

Current modules:

- `app`: Android application entry point and composition root.
- `core:designsystem`: generated semantic tokens and the Compose theme.
- `feature:home`: home UI state, fixtures, and screen sections.
- `feature:catalog`: library, favorites, search, and book-detail baselines.
- `feature:settings`: device, reading, sync, and connection setting baselines.
- `shared`: Kotlin Multiplatform navigation and domain foundations.

Responsive previews cover phone portrait, short-height landscape, and tablet
windows. In the APK, primary navigation and local UI state are functional while
network, database, download, and reader actions remain intentionally inert.

Planned reader boundary:

- Compose owns the app shell, catalog, settings, book detail, and manga reader.
- The first EPUB reader implementation keeps the existing HTML/CSS renderer inside a local, restricted WebView so pagination, ruby text, vertical writing, and inline EPUB content remain consistent with the Web client.
- Navigation, progress, settings, and selection state remain native and are exchanged through a narrow reader bridge.

Before adding or changing visual constants in Android, update `design/tokens.json` and run `npm run design:generate` from the repository root.
