# Koyomi Android

This directory currently contains the generated Compose design contract. It intentionally does not define an application id, signing configuration, backend endpoint, or release channel yet.

The Android client will follow the same feature-first MVVM boundaries as the Web client:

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

Planned rendering boundary:

- Compose owns the app shell, catalog, settings, book detail, and manga reader.
- The first EPUB reader implementation keeps the existing HTML/CSS renderer inside a local, restricted WebView so pagination, ruby text, vertical writing, and inline EPUB content remain consistent with the Web client.
- Navigation, progress, settings, and selection state remain native and are exchanged through a narrow reader bridge.

Before adding or changing visual constants in Android, update `design/tokens.json` and run `npm run design:generate` from the repository root.
