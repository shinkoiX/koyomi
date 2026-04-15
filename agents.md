# Koyomi Agent Guidelines

## Goal

This project should stay easy to scale from a small frontend prototype into a production-ready app with more pages, reusable UI, and backend API integration.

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

## Architecture

Use MVVM as the default frontend structure:

- `View`: page components and presentational UI only.
- `ViewModel`: state orchestration, UI behavior, derived data, interaction handlers.
- `Model`: domain types, DTOs, schema definitions, adapters, API contracts, and transformation logic.

Views should not contain business logic, data-fetch orchestration, or formatting logic that belongs to a reusable model or view model layer.

View models should not render layout-heavy JSX unless there is a very strong reason.

Models should stay framework-light whenever possible.

## Directory Direction

Target a structure close to this as the app grows:

```text
src/
  app/
    providers/
    router/
    styles/
  pages/
    Home/
      HomePage.tsx
      HomeView.tsx
      HomeViewModel.ts
  components/
    ui/
    shared/
  features/
    reader/
    library/
  models/
    book/
    user/
  services/
    api/
    http/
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
