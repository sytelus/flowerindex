# Testing strategy

The Flower Index protects two equivalent application forms: modular source served from `index.html` and the committed standalone `flowerindex.html`. Verification is layered so a fast failure identifies whether the problem is style, static structure, domain behavior, persistence, or a browser journey.

## Commands

```powershell
npm ci
npm run format
npm run build
npm test
npm run test:e2e
```

- `npm run format` applies the repository's Prettier rules.
- `npm run build` regenerates the standalone edition. It fails if the source HTML no longer contains exactly one CSS marker and one module-script marker.
- `npm test` runs ESLint, checks formatting, verifies that `flowerindex.html` matches current source, validates both HTML files, parses the standalone script, and runs Node unit tests.
- `npm run test:e2e` starts Vite and runs Playwright in Chromium.
- `npm run test:all` combines the static/unit and browser suites.

CI uses `npm ci`, `npm test`, and `npm run test:e2e`. It never silently regenerates stale committed output.

## Test ownership

- `tests/art-model.test.mjs` owns the renderer trust boundary and numeric/schema clamps.
- `tests/interpreter.test.mjs` owns phrase interpretation and deterministic seeded output.
- `tests/domain.test.mjs` owns months, genomes, taxonomy, hybrid/branch inheritance, insights, hostile keys, and dependent-record deletion.
- `tests/storage.test.mjs` owns migration, normalization, recovery, drafts, blocked browser storage, identities, references, and backup compatibility.
- `tests/repository.test.mjs` owns IndexedDB revision ordering and hydration direction.
- `tests/e2e/flower-index.spec.mjs` owns primary creation, draft recovery/discard, Living Index lineage, origin-preserving navigation, and automated accessibility journeys.

Tests should reproduce the bug they protect and assert user-meaningful state rather than implementation details. Persistence tests use isolated in-memory localStorage or IndexedDB implementations and must not write to a real browser profile.

## Manual release checklist

Automated tests do not evaluate illustration aesthetics, downloaded-file appearance, browser storage quotas, or every assistive-technology combination. Before a release:

1. Exercise onboarding and the first-flower flow with keyboard only.
2. Recover and discard a draft after reload; verify a saved draft does not produce a false unload warning.
3. Create, edit, refine, undo/redo/reset, favorite, search, sort, duplicate, branch, cross, and delete specimens.
4. Confirm detail Back returns to the book, library, and Living Index origins.
5. Create/edit worlds, relationships, expeditions, and publication metadata.
6. Export and restore a JSON backup; inspect PNG and printable field-guide downloads.
7. Reload after rapid edits and verify the newest revision survives.
8. Check narrow and wide layouts, light/dark/system themes, reduced motion, focus visibility, dialogs, and canvas descriptions.
9. Test offline reload from an HTTP-served origin after the service worker has cached the app shell.

Record any visual comparison evidence in `design-qa.md`; do not commit Playwright reports or browser profiles.
