# Changelog

Notable changes to The Flower Index are recorded here. Dates use `YYYY-MM-DD`.

## Unreleased

### Added

- Complete bounded illustration-model normalization for stored, imported, and draft artwork
- Serialized IndexedDB persistence tests and automated serious/critical accessibility checks
- ESLint, Prettier, generated-artifact freshness validation, and a documented test strategy
- Regression coverage for hostile grouping keys, blocked storage, duplicate identities, dangling references, month ranges, deletion cleanup, and draft discard behavior
- A first-party vector browser/installable-app icon cached with the offline shell

### Changed

- Inclusive and year-wrapping bloom-month ranges now populate every month in the range
- Back navigation from specimen details now returns to the originating book, library, or Living Index view
- Saving a specimen clears filters that would otherwise hide it and selects its location in the active sort order
- The standalone build now fails on missing markers and can verify committed output without rewriting it
- IndexedDB hydration now refreshes an older mirror, and rapid writes cannot overwrite a newer revision
- Browser journeys now fail on uncaught page errors or console errors and smoke-test the standalone edition

### Fixed

- Repaired incomplete genomes and partial illustration objects before use
- Prevented duplicate IDs and plate numbers, prototype-key aggregation failures, dangling ecology/expedition references, and self-relationships
- Prevented future-version legacy backups from being silently downgraded
- Prevented storage access exceptions and late IndexedDB events from escaping as unhandled failures
- Prevented an ordinary save from overwriting corrupt/newer primary data and kept restore revisions monotonic
- Kept recovered new drafts behind discard confirmation while avoiding unload prompts for work already autosaved
- Removed stale renderer calculations and corrected two-line label ellipsis

## 0.2.0 - 2026-07-30

### Added

- Modular source architecture with a reproducibly generated standalone edition
- Browser-local draft autosave and reload recovery
- Search, sorting, favorites, tags, duplication, and a visual table of contents
- Editable JSON backup and validated restore
- Studio undo, redo, reset, and responsive preview rendering
- System/light/dark theme control and offline application-shell caching
- Unit and Playwright end-to-end test coverage
- Architecture and updated privacy/development documentation
- GitHub issue forms, pull request guidance, dependency updates, and continuous validation
- Standard editor, line-ending, and ignore rules
- Version 3 world-aware data model with automatic version 1/2 migration
- Editable worlds, regions, biomes, taxonomy, bloom months, ecological roles, and provenance
- Garden, atlas, bloom calendar, lineage cabinet, ecology ledger, expedition journal, and publication desk
- Deterministic botanical genomes, cross-pollination, and non-destructive specimen branches
- IndexedDB durability mirror and automatic previous-state recovery snapshots
- Per-world portable bundles and printable self-contained HTML field guides
- Domain, migration, recovery, and living-index browser tests

### Changed

- Reduced required field notes to name, colors, and description while keeping richer notes optional
- Replaced timed destructive confirmation with accessible untimed dialogs
- Improved keyboard focus management, canvas descriptions, responsive controls, and validation feedback
- Hardened stored/imported data normalization and preserved corrupt state for recovery

## 0.1.0 - 2026-07-30

### Added

- Browser-local imaginary flower collection
- Field-note and optional-lore editor
- Description-driven procedural botanical renderer
- Illustration refinement controls
- Responsive book navigation and flower detail pages
- PNG plate download
