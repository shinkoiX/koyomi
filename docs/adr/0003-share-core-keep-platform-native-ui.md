# Share the application core while keeping platform-native UI

Koyomi will share domain models, networking, persistence, and synchronization through Kotlin Multiplatform, while Android uses Jetpack Compose and a future iOS client uses SwiftUI. Platform navigation, view models, background execution, secure storage, and reader presentation remain outside the shared core so neither client is forced into the other platform's UI or lifecycle model.
