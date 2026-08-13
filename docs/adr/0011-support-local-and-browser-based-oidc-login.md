# Support local and browser-based OIDC login

The first Android release will support both existing local credentials and OIDC-configured servers. OIDC authentication will run in an Android Auth Tab backed by the user's browser and return through its activity-result callback with a one-time exchange. This keeps the sign-in experience within the app task while preserving browser cookies and isolating identity-provider credentials from Koyomi. A native deep-link callback remains available for browsers that do not support Auth Tabs.
