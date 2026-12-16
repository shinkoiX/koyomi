# Koyomi

Koyomi is a personal, self-hosted reading system for novels and manga. It pairs a TypeScript/SQLite server and Web Management & Reading Client with a native Android Reading Client.

## Features

- **Multi-format library**
  - **Novels**: `EPUB`, `TXT`, `AZW3`, `MOBI`
  - **Manga**: `CBZ` / `ZIP`, `CBR` / `RAR`, `CB7` / `7Z`, `EPUB`, `PDF`
- **Dedicated reading experience**
  - Horizontal and vertical text layout, page-turn and continuous scroll modes, scoped book CSS support, and customizable typography/themes
  - Manga single-page and double-page spread layouts, RTL/LTR reading directions, zoom, and volume completion tracking
  - Cross-device reading progress synchronization with revision awareness
  - Optional AI translation in the reader supporting OpenAI-compatible and Google Gemini APIs (including streaming reasoning display)
- **Web management client**
  - Shelf management, filesystem scanning, and resumable chunked uploads
  - Series grouping, favorites, completion status, and a desktop-friendly Metadata Manager
  - Extensible metadata source plugin architecture (e.g. Rakuten Books)
- **Native Android client (`android/`)**
  - Built with Jetpack Compose and a Kotlin Multiplatform shared layer
  - Local reader snapshots/caching, synced reading progress, and reader preferences
- **Authentication & security**
  - Single-reader authentication via local hashed credentials (`local`) or OpenID Connect with PKCE (`oidc`)
  - Encrypted storage for configured API keys and plugin secrets

> **Scope note**: Koyomi is designed for personal, single-reader self-hosting rather than multi-tenant public deployments.

## Quick Start (Docker Compose)

1. Copy the example environment file and configure your secrets:

   ```bash
   cp .env.example .env
   ```

2. Generate a secret key (`KOYOMI_SECRET_KEY`) and a local password hash (`KOYOMI_AUTH_PASSWORD_HASH`):

   ```bash
   openssl rand -hex 32
   ```

   If you have Node.js installed locally, you can generate the password hash with:

   ```bash
   npm run auth:hash-password
   ```

   Set `KOYOMI_PUBLIC_ORIGIN`, `KOYOMI_ALLOWED_ORIGINS`, `KOYOMI_SECRET_KEY`, `KOYOMI_AUTH_USERNAME`, and `KOYOMI_AUTH_PASSWORD_HASH` in `.env`. See [docs/authentication.md](docs/authentication.md) for OIDC setup.

3. Start the server:

   ```bash
   docker compose up -d
   ```

   By default, Koyomi listens on port `4000`, stores its SQLite database and caches in `./data`, and mounts your library directory at `./library`.

## Local Development

Requirements: Node.js 22+ and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

- Web client (Vite): `http://localhost:11114`
- API server (Express): configured via `SERVER_HOST` / `SERVER_PORT` in `.env` (default `127.0.0.1:4000`)

Useful scripts:

- `npm run check` — run design/icon checks, ESLint, TypeScript checks, client & server tests, and the production build
- `npm test` — run server and client tests
- `npm run build` — build the production client bundle (with performance budget checks) and server

## Android Client

- **Prebuilt APKs**: Download signed release APKs (`koyomi-android-*.apk`) and `.sha256` checksums from [GitHub Releases](../../releases).
- **Build from source**: Requires JDK 17 and Android SDK 36.

  ```bash
  cd android
  ./gradlew :app:assembleDebug
  ```

## Project Structure

```text
src/       Web client (React, Vite, Tailwind CSS)
server/    Backend API, SQLite repositories, format scanners, and metadata plugins
shared/    Framework-free modules shared between web client and server
android/   Native Android client (Jetpack Compose + KMP shared module)
docs/      Architecture notes, authentication guide, and ADRs
```

## Documentation

- [Authentication Guide](docs/authentication.md)
- [Domain Language & Context](CONTEXT.md)
- [Architecture Decision Records](docs/adr)

### Optional Signed Media Redirect

To keep the web shell and OAuth login on your main origin while offloading heavy cover, EPUB resource, manga page, and download traffic to a separate direct origin, configure:

```dotenv
KOYOMI_PUBLIC_ORIGIN=https://koyomi.example.com
KOYOMI_ALLOWED_ORIGINS=https://koyomi.example.com
KOYOMI_MEDIA_REDIRECT_ORIGIN=https://media.example.com:8443
# KOYOMI_MEDIA_REDIRECT_TTL_SECONDS=21600
# KOYOMI_MEDIA_REDIRECT_SECRET=replace-with-generated-random-secret
# KOYOMI_TRUSTED_PROXIES=127.0.0.1,172.18.0.0/16
```

Leave `KOYOMI_MEDIA_REDIRECT_ORIGIN` empty to keep all media served directly from the current origin. When running behind a reverse proxy on localhost or a Docker bridge network, configure `KOYOMI_TRUSTED_PROXIES` so Koyomi distinguishes proxied public clients from direct LAN/loopback access.

## License

Released under the [MIT License](LICENSE).
