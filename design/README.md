# Koyomi cross-platform design contract

`tokens.json` is the source of truth for visual values shared by the Web and Android clients.

Run `npm run design:generate` after changing the source file. The generator updates:

- `src/theme/generatedTokens.css` for Tailwind and CSS consumers.
- `src/theme/generatedTokens.ts` for Web behavior and tests.
- `android/core/designsystem/.../GeneratedDesignTokens.kt` for Jetpack Compose.

Run `npm run design:check` in CI to reject stale generated files. Generated files must not be edited directly.

`visual-test-contract.json` defines the stable environment, reference window sizes, and required UI states for Web and Android screenshot tests. CSS pixels and Android dp are treated as the same logical layout unit at the reference font scale. Platform-specific text antialiasing differences require review, while geometry, wrapping, column counts, and cover ratios are contractual.

The fixture names in the visual test contract are stable cross-platform identifiers. Their API payloads will be added with the Web screenshot harness and consumed by Android previews and screenshot tests from the same files.
