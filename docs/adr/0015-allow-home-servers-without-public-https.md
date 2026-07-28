# Allow home servers without public HTTPS

The Android client must connect to household Koyomi deployments that expose only local-network HTTP or use a self-signed certificate. The app will present a first-use security warning for such a server instead of requiring public HTTPS infrastructure; the exact certificate trust and renewal interaction is deferred to implementation.
