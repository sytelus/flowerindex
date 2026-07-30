# Vision execution map

Version 0.2 turns The Flower Index from a generator and gallery into a local-first creative world. This document records what is working now, what is partially realized, and what remains gated by explicit product decisions in [VISION.md](../VISION.md).

## Implemented

| Vision capability              | Version 0.2 implementation                                                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Durable local-first foundation | Version 3 normalized schema, automatic version 1/2 migration, previous-state recovery snapshot, IndexedDB durability mirror, complete JSON backup, per-world bundle, and reproducible standalone build |
| World-aware records            | Multiple editable worlds; each flower can carry region, biome, climate context, bloom months, family, genus, ecological role, and taxonomy notes                                                       |
| Living index                   | Garden, structured atlas, twelve-month bloom calendar, lineage cabinet, ecology ledger, expedition journal, and publication desk                                                                       |
| Transparent inheritance        | Deterministic versioned genome derived from visible art traits, two-parent cross-pollination, parent IDs, generation, seeded variation, and readable provenance                                        |
| Safe experimentation           | Studio undo/redo/reset, exact duplication, non-destructive branch creation, and revision events                                                                                                        |
| Ecological systems             | Editable roles and directed flower-to-flower relationships with observations; pollinator and ecosystem summaries                                                                                       |
| Preservation and publication   | Full backups, previous-state restore, single-world bundles, PNG plates, and self-contained printable HTML field guides with embedded artwork and structured records                                    |
| Trust and accessibility        | No account, network API, analytics, or upload; keyboard-operable views and dialogs; semantic records; responsive book/sheet layouts; reduced-motion and theme support                                  |

## Partially realized

- World context is visible and editable, and the local engine derives taxonomy/genomes from accepted records. Fine-grained “pin or ignore this suggestion” controls remain future studio work.
- Atlas is a region-and-biome field index. Freeform map drawing and garden scene composition are not yet implemented.
- Publication produces a durable print-ready HTML volume. Dedicated PDF pagination, bleed, CMYK/color profiles, 300-DPI guarantees, contents generation, and vector output need a specialized export pipeline.
- Branch history and provenance are durable, but visual side-by-side comparison and a complete revision graph are not yet present.
- Search remains immediate and suitable for normal personal collections; the 5,000-specimen performance target has not yet been benchmarked.
- IndexedDB provides a durable mirror and revision recovery. A transactional IndexedDB-first repository with integrity manifests remains a later hardening step.

## Intentionally deferred

The repository does not silently decide the product-owner questions named in the vision. Version 0.2 does not add:

- mandatory accounts, hosted sync, public feeds, collaboration, or share links
- remote or model-based AI interpretation
- monetization, analytics, licensing, marketplaces, or extension execution
- WebGL/WebGPU rendering tiers
- classroom identity or student-data systems

Those capabilities require explicit ownership, privacy, security, sustainability, and licensing decisions. The offline single-file core remains fully useful without them.

## Verification

The implementation is protected by unit tests for deterministic interpretation/inheritance, art safety, world insights, deletion integrity, repository ordering, migration, normalization, drafts, recovery, and backup validation. Browser tests exercise the first-flower journey, editing/favorites/search, draft recovery and discard, Living Index navigation, bloom calendars, cross-pollination, accessibility rules, runtime-error monitoring, and the standalone build. Design QA records the compared desktop and mobile states in [`design-qa.md`](../design-qa.md).
