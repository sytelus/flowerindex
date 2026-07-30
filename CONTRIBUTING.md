# Contributing

Thanks for helping improve The Flower Index.

## Local setup

1. Fork or clone the repository.
2. Install Node.js 24.8 or newer.
3. Run `npm ci`.
4. Run `npm run dev` and open the printed local URL.

The shipped app remains framework-free and has no runtime package dependencies. Development tools build, validate, and test it.

## Making changes

- Edit `index.html`, `styles.css`, and files under `src/`; regenerate `flowerindex.html` with `npm run build`.
- Keep the standalone edition and source edition behaviorally equivalent.
- Preserve local-only data handling unless a reviewed change deliberately updates that contract.
- Treat entered and imported text as untrusted. Prefer `textContent` and DOM construction over HTML injection.
- Keep destructive actions behind clear, untimed confirmation and preserve backup compatibility where possible.
- Maintain keyboard access, focus visibility and restoration, responsive layouts, themes, reduced motion, and useful text alternatives.
- Avoid external fonts, scripts, trackers, and other runtime network dependencies.
- Update the README, privacy notes, architecture notes, tests, and changelog when behavior changes.

## Validation

Run:

```powershell
npm run format
npm run build
npm test
npm run test:e2e
```

`npm test` deliberately checks the committed standalone file instead of rebuilding it. Run `npm run build` whenever source HTML, CSS, or JavaScript changes. See [docs/TESTING.md](docs/TESTING.md) for test ownership, commands, and the manual release checklist.

A complete manual smoke pass should include first-run onboarding, draft recovery and discard confirmation, required-field validation, create/edit/studio history, search/sort/favorites, origin-preserving back navigation, duplicate/delete and dependent-record cleanup, backup/restore, PNG download, reload persistence, narrow and wide layouts, keyboard-only navigation, and light/dark/reduced-motion preferences.

## Pull requests

Keep pull requests focused. Describe the user-visible change, data/privacy impact, backup compatibility, and checks performed. Do not commit `node_modules`, browser profiles, test output, or local editor state.

Security problems should follow [SECURITY.md](SECURITY.md). Because the repository currently has no reuse license, maintainers should select a project license before accepting contributions whose ownership or redistribution terms require one.
