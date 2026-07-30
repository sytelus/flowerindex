# Architecture

The Flower Index is a static, local-first browser application with modular development sources and a generated standalone edition.

## Runtime flow

```text
field notes -> interpreter -> versioned art model -> canvas renderer -> PNG/field guide
     |                            |                         |
     +-> draft storage            +-> genome/provenance    +-> standalone HTML
                                          |
worlds <-> flowers <-> relationships <-> expeditions
                     |
normalized localStorage <-> IndexedDB mirror <-> JSON backup/recovery
```

`src/app.js` owns screen state, accessible dialogs, drafts, book/library views, Living Index views, studio history, and user actions. `src/domain.js` owns deterministic world concepts: months, taxonomy defaults, genomes, hybrids, branches, deletion integrity, and aggregate insights. `src/interpreter.js` converts descriptive phrases into a versioned procedural art model. `src/art-model.js` completes and bounds that model before it reaches `src/renderer.js`, which can therefore render without trusting backup JSON. `src/storage.js` is the broader untrusted-data and referential-integrity boundary. `src/repository.js` maintains a best-effort IndexedDB mirror without making asynchronous storage a startup dependency.

## Persistence

The active state format is version 3 and is stored under `flowerindex.v3`. Version 1 and 2 records migrate into a default world without deleting legacy keys. `normalizeState` runs on load, save, repository hydration, and import so runtime code sees one bounded shape. It repairs duplicate world, flower, relationship, expedition, and plate identities; reconciles expedition membership; rejects invalid relationship endpoints; and limits every imported collection and text shape.

Each synchronous save copies the previous valid primary record into `flowerindex.recovery.v1`, advances the revision beyond both the incoming and stored revisions, then writes the new primary record. This keeps revision order monotonic even when restoring an older backup. The same normalized revision enters a serialized IndexedDB write queue so rapid saves cannot finish out of order. At startup, the higher revision wins: a newer IndexedDB copy may hydrate the app, while a newer localStorage copy refreshes the mirror. Unavailable or blocked IndexedDB degrades to localStorage without stopping creation. Corrupt or future-version primary state remains untouched unless the user explicitly confirms a restore.

Backups wrap normalized state with an application identifier, format version, and export timestamp. Import accepts current backups and a limited legacy state shape, then asks before replacing the collection.

Drafts are separate from the saved collection. Form input is debounced into `flowerindex.draft.v1`; studio edits also refresh that draft. Separate baseline and last-saved snapshots distinguish discard confirmation from genuinely unsaved work, so a recovered new draft is not silently thrown away and an already-autosaved draft does not trigger a spurious unload warning. Pressing a flower into the book or explicitly discarding the draft removes it.

## Build outputs

`scripts/build.mjs` verifies unique source markers, bundles `src/app.js` and its imports with esbuild, then inlines the bundled script and `styles.css` into `flowerindex.html`. Its `--check` mode fails when the committed standalone edition is stale. The standalone file remains usable without a build tool or server. `index.html` is the maintainable source entry and enables the service worker when served over HTTP or HTTPS.

## Offline behavior

`sw.js` caches the application shell only. Creative records are not put in the Cache API. A cache-first response makes repeat visits resilient to a temporary network loss while successful uncached GET responses refresh the cache.

## Security and accessibility boundaries

- User and backup text is inserted with `textContent`, not interpreted as HTML.
- Import limits record count, string lengths, finite numbers, JSON depth, and object/array sizes.
- Art, world, relationship, expedition, lineage, genome, and publication fields are normalized at the same boundary.
- User-controlled grouping keys use prototype-free maps.
- Destructive collection replacement and flower deletion use modal confirmation with focus containment and restoration.
- Inactive screens and modal backgrounds are inert where supported.
- Canvas plates have programmatic descriptions; the structured record remains the primary semantic representation.

## Testing

Unit tests cover art-model safety, deterministic interpretation and inheritance, taxonomy/genome derivation, adversarial world keys, deletion integrity, repository ordering, version 2 migration, previous-state recovery, blocked storage, draft lifecycle, identity repair, and backup validation. Playwright covers creation, editing, search, reload recovery and discard confirmation, origin-preserving Living Index navigation, bloom calendars, hybrid cultivation, and automated accessibility rules. Formatting, lint, HTML, generated-output, and bundled-script checks protect both entry points.

See [DATA_FORMAT.md](DATA_FORMAT.md) for the persisted schema, [TESTING.md](TESTING.md) for the verification strategy, and [VISION_EXECUTION.md](VISION_EXECUTION.md) for implemented and deferred vision capabilities.
