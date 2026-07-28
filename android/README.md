# Koyomi Android

This directory contains the first native Android client milestone: a Jetpack Compose implementation of the home screen. The screen currently uses local fixtures and does not connect to the backend.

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
./gradlew testDebugUnitTest lintDebug assembleDebug
```

The debug APK is written to:

```text
app/build/outputs/apk/debug/app-debug.apk
```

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
```

Current modules:

- `app`: Android application entry point and composition root.
- `core:designsystem`: generated semantic tokens and the Compose theme.
- `feature:home`: home UI state, fixture model, reusable sections, and screen.

Planned reader boundary:

- Compose owns the app shell, catalog, settings, book detail, and manga reader.
- The first EPUB reader implementation keeps the existing HTML/CSS renderer inside a local, restricted WebView so pagination, ruby text, vertical writing, and inline EPUB content remain consistent with the Web client.
- Navigation, progress, settings, and selection state remain native and are exchanged through a narrow reader bridge.

Before adding or changing visual constants in Android, update `design/tokens.json` and run `npm run design:generate` from the repository root.
