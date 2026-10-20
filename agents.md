# Koyomi Agent Guidelines

## Goal

This project should stay easy to scale from a local full-stack reader app into a production-ready app with more pages, reusable UI, backend API growth, and durable local data handling.

All implementation work should optimize for maintainability, clear ownership, and safe iteration.

## Core Rules

- Follow MVVM architecture.
- Apply SRP strictly. One module should have one clear responsibility.
- Keep a single code file under roughly 300 to 500 lines whenever practical.
- Prefer extracting components, view models, hooks, mappers, and theme tokens over growing large files.
- Build in English first for all default copy and identifiers.
- Preserve i18n readiness from the beginning.
- Prefer reusable components over repeated markup or duplicated `className` strings.
- Keep the directory structure explicit and predictable so API integration and new pages can be added without refactoring the whole app.
- Keep backend route handling, request parsing, services, repositories, and filesystem/database concerns separated.

## Commands

- `npm run dev`: run the Vite client and Express server together.
- `npm run dev:client`: run only the Vite client on port 11114.
- `npm run dev:server`: run only the Express server through `tsx watch`.
- `npm run build`: build the client and server.
- `npm test`: run all client and server tests.
- `npm run test:client`: run frontend model and router tests.
- `npm run test:server`: run Node tests for server modules serially.
- `npm run lint`: run ESLint and TypeScript checks for both client and server.
- `npm run check`: run lint, all tests, and the production build.

## Architecture

Use MVVM as the default frontend structure:

- `View`: page components and presentational UI only.
- `ViewModel`: state orchestration, UI behavior, derived data, interaction handlers.
- `Model`: domain types, DTOs, schema definitions, adapters, API contracts, and transformation logic.

Views should not contain business logic, data-fetch orchestration, or formatting logic that belongs to a reusable model or view model layer.

View models should not render layout-heavy JSX unless there is a very strong reason.

Models should stay framework-light whenever possible.

## Frontend Directory Direction

The current frontend is feature-first. Keep feature-specific views, hooks, models, and components inside the owning feature:

```text
src/
  app/
    router/
  components/
    shared/
  features/
    library/
      components/
      hooks/
      models/
      pages/
    reader/
    settings/
  services/
    http/
    library/
  hooks/
  i18n/
  theme/
    tokens.ts
  utils/
```

Rules for structure:

- Put page-specific code near the page.
- Put cross-page reusable logic in `components`, `features`, `models`, `services`, or `hooks`.
- Keep API client code out of page files.
- Keep theme tokens centralized.
- Avoid dumping unrelated helpers into a generic `utils` file.

## Backend Direction

The backend is a TypeScript Express app in `server/`. Keep it modular by responsibility:

```text
server/
  index.ts                  # app wiring, HTTP middleware, static serving, route registration, listen
  http/
    *RequestParsers.ts      # request-body/query/path parsing and validation grouped by API area
    directoryBrowser.ts     # filesystem directory browsing helper used by HTTP routes
    routes/
      *Routes.ts            # Express route registration grouped by API area
  library/
    shelfRepository.ts      # shelf persistence and shelf lifecycle errors
    favoriteBookRepository.ts # favorite book persistence and catalog projections
    readingProgress*.ts     # reader progress persistence and request parsing
    uploadService.ts        # shelf upload path validation and streamed file persistence
  books/
    *Repository.ts          # book, book file, and catalog projection persistence
    *Mappers.ts             # row-to-domain mapping helpers
  catalog/
    *ReadingBooks.ts        # reading-progress-aware catalog book projections
    *Collections.ts         # shelf collection grouping and summary/detail projection helpers
  epub/
    coverAssetProcessor.ts # cover image persistence and thumbnail generation
    *Html*.ts               # reader HTML node traversal, link/image rewriting, and render helpers
    *Reader.ts              # EPUB spine/TOC chapter grouping and reader chapter selection
    *ReaderService.ts       # reader payload and resource loading APIs
    *ReaderTypes.ts         # EPUB reader-specific records
    *Scanner.ts             # EPUB metadata and cover extraction
    *TocParser.ts           # EPUB nav/NCX TOC parsing
    *XmlUtils.ts            # EPUB XML and ZIP path helpers
  metadata/
    bookMetadataIdentityRepository.ts # external metadata source identity persistence
    *Records.ts             # metadata normalization and presentation helpers
    *Results.ts             # scrape result helpers
  plugins/
    *Plugin.ts              # plugin manifests, capabilities, and host integration contracts
    */                      # plugin-specific implementation folders such as rakutenBooks/
  scanning/
    shelfScanner.ts         # shelf scan orchestration and missing-file detection
    shelfScanPreparation.ts # file discovery, hashing, metadata scan preparation, concurrency helpers
    shelfScanMerge.ts       # persistence merge for prepared scan results
  settings/
    appSettingsStore.ts     # shared app_settings JSON persistence helpers
    secretCrypto.ts         # encrypted secret helpers and encrypted record validation
    *SettingsRepository.ts  # setting-area defaults, normalization, and read/write APIs
  translation/
    *Providers.ts           # provider-specific translation request execution
    *Repository.ts          # translation cache persistence
    *Events.ts              # SSE event formatting
  *Service.ts               # domain orchestration and integration logic
  *Repository.ts            # SQLite persistence and data access
  *Request.ts               # request-specific parsers for complex endpoints
  *Types.ts or types.ts     # API/domain records and DTOs
  *.test.ts                 # focused Node tests beside the module under test
```

Rules for backend structure:

- Keep `server/index.ts` focused on Express wiring and route handlers. Do not add large validators, mappers, filesystem walkers, or business workflows directly there.
- Keep route handlers in `server/http/routes/*Routes.ts`, grouped by API area such as library, books, metadata, reader, and settings.
- Put request validation in `server/http/*RequestParsers.ts` or a feature-specific `*Request.ts` module.
- Put domain orchestration in services. Services may call repositories, filesystem helpers, plugin integrations, and mappers.
- Put SQLite reads/writes in repositories. Avoid raw SQL in route handlers and services unless a module is already a repository.
- Prefer domain folders for large areas such as `library/`, `books/`, `catalog/`, `metadata/`, `settings/`, `translation/`, `epub/`, and `scanning/`; root-level files may stay as compatibility barrels during incremental moves.
- New metadata source and scraping development must use plugin boundaries. Keep provider-specific metadata scraping out of the main application trunk; core metadata code may define plugin contracts, dispatch, shared persistence, and UI wiring only.
- Do not subdivide `server/plugins/` by capability category such as `metadata/`; each plugin gets its own direct implementation folder such as `server/plugins/rakutenBooks/`.
- Keep service files as public orchestration APIs. Move reusable context lookup, record mapping, provider calls, request throttling, ranking, and render helpers into domain submodules when they grow.
- Keep filesystem path normalization in path-focused helpers such as `pathUtils.ts`, upload handling in `uploadService.ts`, and HTTP directory browsing in `server/http/directoryBrowser.ts`.
- Prefer explicit error classes for expected failures that routes need to map to `4xx` responses.
- Log unexpected backend failures with the request logger before returning `500`.

## Shared Code

`shared/` holds framework-free modules used by both the Express server and the Vite client, such as EPUB book-style policy and selector scoping in `shared/epubBookStyles/`.

- Keep shared modules pure: no Node, DOM, React, or Express imports.
- Import sibling shared files with `.js` extensions so both NodeNext and the Vite bundler resolve them.
- Put tests beside the module as `*.test.ts`; `npm run test:server` runs them.

## Plugin Development Rules

- Put each plugin in one direct child folder under `server/plugins/`, such as `server/plugins/rakutenBooks/`. Do not create capability buckets like `server/plugins/metadata/` or `server/plugins/readers/`.
- Each plugin must expose one manifest file named `*Plugin.ts`. The manifest is the only file the host registry should import from that plugin folder.
- Plugin manifests must declare `id`, `name`, `description`, `category`, `builtIn`, `locked`, `capabilities`, and the capability handlers they implement.
- Use `server/plugins/pluginContracts.ts` for host-facing contracts. If a new plugin needs a new host capability, extend the shared contract first and document what the capability is used for in that contract file.
- Keep provider-specific code inside the plugin folder: external API requests, scraping, matching, ranking, rate limiting, provider data types, provider request parsing, and provider config repositories.
- Keep the main application trunk provider-agnostic. Core code may register plugins, dispatch by plugin/source id, render plugin-declared configuration fields, persist shared identity records, and expose generic routes; it must not import provider internals or branch on provider ids.
- Plugin configuration must be declared by the plugin manifest and handled by the plugin config handler. Store plugin secrets through `settings/secretCrypto.ts` and shared app settings helpers; do not add provider-specific config repositories under `server/settings/`.
- Frontend plugin UI should render from plugin descriptors and config field descriptors. Do not hard-code provider-specific forms or source ids in React components or view models.
- Metadata source plugins must implement the metadata source contract and return normalized host metadata records. Preserve local-only fields, such as file covers, in the plugin adapter when the external provider should not own them.
- Tests for provider behavior should import plugin public APIs or exercise host dispatch with the plugin enabled. Do not test provider internals through trunk-only hard-coded branches.

## Component Rules

- Prefer composition over copy-pasting JSX.
- If the same visual pattern appears twice, consider extracting a reusable component.
- If the same Tailwind utility group appears repeatedly, extract a component or shared style abstraction.
- Keep presentational components stateless when possible.
- Pass data in a normalized, explicit shape.
- Avoid components that mix layout, fetching, transformation, and interaction logic all together.

## Styling Rules

- Prefer semantic theme tokens over hard-coded color values.
- Define colors in terms like `surface`, `text-primary`, `text-muted`, `accent`, `border-subtle`, `danger`, not raw brand-specific literals inside components.
- Centralize tokens before scaling page work.
- Prefer consistent spacing, radius, shadow, and typography tokens where repetition starts to appear.
- Avoid scattering one-off inline style decisions across views.

## i18n Rules

- Write source copy in English first.
- Keep text easy to extract into translation resources later.
- Avoid hard-coding user-facing copy deep inside reusable logic.
- Prefer central message keys or at least a clear migration path to message catalogs.
- Do not couple domain logic to a specific language.

## File Size and SRP

- When a file approaches 300 lines, check whether it should be split.
- When a file exceeds 500 lines, split it unless there is a strong structural reason not to.
- Split by responsibility, not arbitrarily.
- Good split targets include:
  - view vs view model
  - feature section components
  - domain constants
  - API mapping logic
  - theme tokens

## API Readiness

- Prepare the codebase for future real API integration.
- Separate mock data from components.
- Define domain models and response mapping in dedicated files.
- Keep networking concerns in `services/api` or equivalent.
- Avoid wiring fetch logic directly into large page components.
- Keep server API response shapes typed in shared backend model files and mapped before they reach frontend view models.

## Data and Secrets

- Local app data lives under `data/` and user library uploads under `library/`; do not hard-code absolute machine-specific paths in source.
- Store encrypted plugin/API secrets through the existing secret helpers and settings repositories.
- Do not log raw secret values, access keys, uploaded file contents, or full translation text.
- Keep generated runtime outputs such as `dist/`, `data/logs/`, cover caches, and uploaded books out of source edits unless the task explicitly targets them.

## Naming

- Use clear English names.
- Prefer domain-based names over vague names like `data`, `helper`, `temp`, or `misc`.
- Name files by responsibility, such as `BookCard.tsx`, `LibraryViewModel.ts`, `bookMapper.ts`, `readerTokens.ts`.

## Delivery Standard

Before finishing a change, check:

- Does the code still follow MVVM?
- Is responsibility separation clear?
- Are semantic tokens used instead of hard-coded theme values where appropriate?
- Is repeated UI extracted into reusable components?
- Is the change still ready for i18n and later API integration?
- Did any file grow large enough to justify splitting?

## Anti-Patterns

- Giant page files with data, state, styling, and layout all mixed together.
- Repeated `className` blocks across multiple components.
- Hard-coded colors scattered through JSX.
- Mock data embedded permanently inside views.
- Business logic directly inside UI rendering branches.
- Adding new pages without defining clear folder boundaries.
