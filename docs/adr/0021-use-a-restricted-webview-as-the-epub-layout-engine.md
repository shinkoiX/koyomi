# Use a restricted WebView as the EPUB layout engine

The Android EPUB reader will use Jetpack Compose for navigation, gestures, settings, progress, selection actions, and overlays, while a restricted local WebView renders EPUB XHTML and CSS features such as ruby text, vertical writing, line-breaking behavior, and inline images. Manga rendering remains native Compose, and the WebView communicates through a narrow typed bridge rather than owning application state.
