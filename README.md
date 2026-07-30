# The Flower Index

The Flower Index is a private, local-first living world for inventing flowers. Describe a specimen in words, grow a procedural botanical plate, refine it, and press it into a collection that reveals habitats, bloom seasons, taxonomy, ecology, and lineage.

The app has no backend, account, analytics, or runtime package dependencies. Source files are used for development, while [`flowerindex.html`](flowerindex.html) is a generated, single-file edition that can be kept or shared as one document.

## Highlights

- Fast field notes with only three required prompts and optional habitat, growing, lore, and collection details
- Autosaved drafts, recovery after reload, immediate validation feedback, and idea prompts
- A local phrase reader that recognizes colors, petal counts and shapes, markings, textures, stems, leaves, glow, and related traits
- Procedural Canvas 2D illustration with undo, redo, reset, live preview, detailed controls, and labeled PNG export
- Search, sort, favorites, tags, book paging, and a visual table of contents
- Editable worlds with garden, atlas, bloom-calendar, lineage, ecology, expedition, and publication views
- Transparent botanical genomes, inferred-but-editable taxonomy, branchable provenance, and deterministic cross-pollination
- Specimen relationships and expedition journals built from the same records as the book
- Printable self-contained HTML field guides and portable per-world bundles
- Editable JSON backup and restore with validation and confirmation before replacement
- Automatic previous-state recovery plus an IndexedDB durability mirror, with lossless migration from version 1 and 2 collections
- System, light, and dark themes; responsive layouts; keyboard navigation; touch swiping; reduced-motion support; and accessible dialog focus handling
- Offline app-shell caching when served over HTTP or HTTPS

## Run it

For the complete single-file edition, open `flowerindex.html` directly. For reliable browser storage and offline support, serve the project on a stable local origin:

```powershell
npm ci
npm run dev
```

Open the local URL printed by Vite. The source entry point is `index.html`.

## Use it

1. Open the book and choose its empty final page.
2. Enter a name, petal colors, and a description. Add optional notes or tags if useful.
3. Grow the illustration, then refine it in the studio.
4. Press the finished plate into the book.
5. Open **Living index** to explore the world as a garden, atlas, calendar, lineage, ecology, or expedition journal.
6. Fork a specimen or cross-pollinate two parents to cultivate a traceable new branch.
7. Use **Publish** to download a printable field guide and **Backup** for a complete editable archive.

Field notes and studio work are saved as a browser-local draft until the flower is pressed into the book or the draft is discarded.

## Data and privacy

The authoritative synchronous copy lives in `localStorage` under `flowerindex.v3`; a matching IndexedDB record improves durability, `flowerindex.recovery.v1` keeps the previous valid state, and unfinished work uses `flowerindex.draft.v1`. Nothing is uploaded by the application. Backups, world bundles, field guides, and PNG files leave the browser only when the user explicitly downloads them.

Browser data is not encrypted and is scoped to the browser profile and origin. Clearing site data, using a private session, or changing origins can make a collection unavailable. See [PRIVACY.md](PRIVACY.md) for the complete data-handling notes.

## Development

Requirements: Node.js 24.8 or newer and npm 11 or newer.

```powershell
npm ci
npm run build
npm test
npm run test:e2e
```

- `npm run build` bundles the modular source and regenerates `flowerindex.html`.
- `npm test` checks formatting and lint rules, verifies that `flowerindex.html` is current, validates both HTML entry points, parses the standalone script, and runs unit tests.
- `npm run test:e2e` launches the app and exercises core browser workflows with Playwright.
- `npm run test:all` runs the complete static, unit, and browser suite.

Do not edit the generated inline CSS or JavaScript in `flowerindex.html` directly. Change `index.html`, `styles.css`, or `src/`, then rebuild.

## Project structure

```text
index.html                  Source HTML entry point
flower-icon.svg             Browser and installable-app icon
styles.css                 Responsive visual system
src/app.js                 UI, navigation, drafts, collection, and dialogs
src/art-model.js           Complete bounded renderer-model normalization
src/domain.js              Worlds, taxonomy, phenology, genomes, hybrids, and insights
src/interpreter.js         Text-to-flower interpretation
src/repository.js          IndexedDB durability mirror
src/renderer.js            Procedural Canvas 2D botanical renderer
src/storage.js             Versioned persistence, normalization, and backups
src/utils.js               Shared pure helpers
flowerindex.html           Generated standalone edition
scripts/build.mjs          Standalone bundler
sw.js                      Offline app-shell service worker
tests/                     Unit, persistence, accessibility, and browser workflow tests
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for design and data-flow details, [docs/TESTING.md](docs/TESTING.md) for the verification strategy, [CONTRIBUTING.md](CONTRIBUTING.md) for contributor guidance, and [CHANGELOG.md](CHANGELOG.md) for notable changes.

## Known limitations

- Collections do not automatically sync between browsers or devices.
- Browser storage and downloaded backups are not encrypted by the app.
- The phrase reader is deterministic pattern interpretation, not a language model, and may miss unusual wording.
- Offline caching requires serving the app; service workers do not run from a direct `file:` URL.
- The atlas is a structured region-and-biome index, not a geographic drawing surface.
- PDF-specific pagination, vector export, visual layer editing, worker rendering, localization, encrypted collaboration, and extensions remain future work; see [docs/VISION_EXECUTION.md](docs/VISION_EXECUTION.md).

## License

No license has been granted for this repository. Copyright remains with the repository owner. Select an explicit license before distributing derivatives or accepting contributions that require licensed reuse.
