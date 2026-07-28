# Local database drives client UI

Android screens will observe a local database projection rather than rendering network responses directly. Network synchronization and offline mutations update that projection, giving online and offline use one state path and allowing the shared core to serve a future SwiftUI client without duplicating cache behavior.
