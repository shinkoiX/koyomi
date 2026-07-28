# Design for Play distribution and signed sideloading

The Android app will comply with Google Play storage, permission, and background-execution constraints while also being distributable as an officially signed APK. Offline content stays in app-owned storage by default, and user-visible file exchange uses system document interfaces rather than broad filesystem access.
