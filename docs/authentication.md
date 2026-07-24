# Authentication

Koyomi supports one authentication mode at a time:

- `local`: the existing Koyomi username and password flow.
- `oidc`: unified sign-in through an OpenID Connect provider.

Set `KOYOMI_AUTH_MODE` independently for each deployment. Local mode remains the default when the variable is omitted.

## Local mode

```dotenv
KOYOMI_AUTH_MODE=local
KOYOMI_AUTH_USERNAME=admin
KOYOMI_AUTH_PASSWORD_HASH=replace-with-generated-password-hash
```

Generate the password hash with `npm run auth:hash-password`.

## Unified OIDC mode

Register Koyomi as a confidential OAuth client using Authorization Code Flow with PKCE. Use a separate client registration and secret for each production or test deployment.

```dotenv
KOYOMI_AUTH_MODE=oidc
KOYOMI_PUBLIC_ORIGIN=https://app.example.test
KOYOMI_OIDC_ISSUER=https://auth.example.test
KOYOMI_OIDC_CLIENT_ID=koyomi-web
KOYOMI_OIDC_CLIENT_SECRET=replace-with-registered-confidential-client-secret
```

The client registration must allow these exact URLs:

```text
Redirect URI: https://app.example.test/api/auth/oidc/callback
Post-logout redirect URI: https://app.example.test/
```

The client needs the `openid`, `profile`, and `email` scopes. Koyomi discovers the provider endpoints from `/.well-known/openid-configuration`, validates the returned RS256 ID Token, and then creates its own HttpOnly application session.

Do not share Koyomi's session cookie with the identity provider domain. Leave `KOYOMI_AUTH_COOKIE_DOMAIN` unset unless another Koyomi subdomain specifically needs the application session.
