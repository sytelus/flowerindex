# The Flower Index: Next-Generation Vision

> Implementation note (2026-07-30): the local-first foundation and the central Living Index experience described here are now implemented in version 0.2. See [docs/VISION_EXECUTION.md](docs/VISION_EXECUTION.md) for the capability map, validation evidence, and explicitly deferred product decisions.

## The north star

The Flower Index should become the most delightful way to turn an imagined flower into a living piece of a world.

It begins with a sentence and ends with something that feels discovered rather than generated: a botanical plate, a field record, a lineage, a habitat, and eventually an entire ecosystem. The product should feel like a private creative instrument and a treasured field guide—not a generic content tool, drawing program, or social feed.

The defining artifact is a volume someone would want to print, keep, revisit, and give to another person.

## Product promise

Anyone should be able to describe a flower in their own words and see a distinctive, editable botanical specimen emerge within minutes. As their collection grows, The Flower Index should reveal connections between specimens and help the user develop a coherent imagined world.

The core experience must remain:

- private by default
- usable offline
- understandable rather than mysterious
- editable at every important step
- portable without an account
- beautiful enough to feel worth keeping
- accessible across input methods, devices, and levels of artistic confidence

## Who it is for

The primary audience is imaginative creators who want the pleasure of discovery without needing illustration expertise:

- worldbuilders, writers, game masters, and concept artists developing fictional ecologies
- families, students, and educators exploring descriptive language, botany, adaptation, and systems thinking
- journalers and casual creators who want a calming, collectible creative ritual
- visual makers who want a fast starting point they can refine and export into other work

The product should welcome a child inventing a moon flower while still offering enough depth for an experienced worldbuilder to construct a consistent flora across regions and generations.

## The next-generation experience

### 1. Imagine

Creation begins with natural language, a sketch, a palette, or a few guided choices. The app asks only questions that unlock meaningful creative possibilities. It can offer evocative prompts, but it never replaces the user's authorship.

The user should see which words influenced color, structure, texture, habitat, and behavior. They can accept, revise, pin, or ignore every interpretation.

### 2. Grow

A flower emerges progressively as the description changes. The preview responds immediately at a lightweight quality level, then resolves into a richer botanical plate.

The studio evolves from a long list of controls into a visual, layered workspace with direct manipulation, meaningful presets, reversible history, comparison views, and precise controls when wanted. Editing remains approachable: users work with ideas such as “more bell-shaped,” “older,” or “adapted to wind,” alongside traditional sliders.

### 3. Discover

Pressing a specimen into the index should feel like a discovery, not merely a save action. The app can reveal a plausible scientific-style name, taxonomy, ecological role, folklore hook, rarity, or related specimen—always as editable suggestions.

Each result is reproducible from a versioned seed and model. A flower can be regenerated, forked, or revisited without losing its identity.

### 4. Cultivate

The collection becomes a living index. Flowers can belong to biomes, regions, seasons, expeditions, taxonomic families, and story collections. Users can map where specimens grow, see flowering calendars, trace pollinator relationships, and identify gaps in an ecosystem.

The book remains the emotional center, while alternate views—atlas, garden, lineage, calendar, and ecology—help the collection become more than a gallery.

### 5. Evolve

Every flower gains a transparent botanical “genome”: inheritable traits for form, palette, growth, habitat, and unusual properties. Users can cross-pollinate two specimens, cultivate generations, introduce environmental pressure, or deliberately preserve a trait.

Variation should be legible. The app explains what came from each parent, what adapted, and what emerged unpredictably. Evolution is a creative system, not a loot-box mechanic.

### 6. Preserve and share

Users can export a complete, durable Flower Index bundle containing records, artwork settings, relationships, and assets. They can also produce polished books, expedition journals, cards, posters, classroom sheets, and high-resolution or vector-ready plates.

Sharing starts with explicit exports and private links. Optional synchronization or collaboration must be end-to-end encrypted, clearly separated from the offline core, and never required to create or recover a collection.

## Signature capabilities

### A world-aware creation engine

New specimens should learn from the user's world without becoming repetitive. Region, climate, existing families, local myths, and ecological gaps can influence suggestions. The user can see and disable each source of context.

### Living taxonomy and lineage

Collections can organize themselves into editable families and genera based on visible traits and user decisions. Lineage views show ancestors, hybrids, mutations, and forks. No generated classification becomes authoritative until the user accepts it.

### Ecological relationships

Flowers can interact with pollinators, soil, weather, neighboring species, cultures, and magic systems. The app highlights contradictions and opportunities: a night-blooming flower with no nocturnal pollinator, a drought region lacking a water-storing plant, or two species competing for the same niche.

### Garden and atlas views

Users can arrange specimens into gardens, wild scenes, maps, and field expeditions. These are composed from the same underlying records, so visual storytelling does not create a second disconnected data model.

### Publication-quality output

Every collection should be able to become a designed artifact. Exports support consistent typography, captions, indexes, page numbering, contents, credits, accessible text, color-safe modes, bleed, and 300-DPI printing. The standalone HTML edition remains a first-class portable artifact.

### Open-ended extensibility

Themes, render styles, interpreters, export layouts, trait libraries, and educational activity packs should have explicit extension boundaries. Extensions must declare capabilities and cannot silently gain access to private collections or the network.

## Experience principles

1. **Wonder before workflow.** Every screen should sustain the feeling of opening, tending, or annotating a treasured field guide.
2. **The book is the interface.** New capabilities should deepen the book metaphor rather than burying it beneath dashboard conventions.
3. **Authorship stays visible.** The user's words, choices, edits, and accepted suggestions remain distinguishable from system inference.
4. **Fast first success, lasting depth.** A first flower takes minutes; a coherent world can reward years of return visits.
5. **Local-first is a product feature.** Offline creation, backup, restore, and portability are core experiences, not technical implementation details.
6. **Determinism earns trust.** Seeds, versions, and explicit migrations make creative work reproducible and recoverable.
7. **Every transformation is reversible.** Exploration should be safe: history, branching, comparison, and non-destructive editing are foundational.
8. **Beauty must remain functional.** Texture and ornament support hierarchy and delight without reducing contrast, responsiveness, or accessibility.
9. **No dark patterns.** The product does not use streak anxiety, artificial scarcity, manipulative notifications, or engagement traps.
10. **Graceful capability tiers.** The core works everywhere; advanced rendering or optional intelligence enhances it without making the basic experience fragile.

## Trust, privacy, and ownership

The Flower Index belongs to its keeper.

- Core creation, editing, browsing, and export require no account or network connection.
- User content is not uploaded, analyzed remotely, or used for model training by default.
- Optional remote features are narrowly scoped, opt-in at the moment of use, and explain exactly what leaves the device.
- Collections have an open, documented, versioned export format.
- Backup verification and restore previews make data safety visible.
- Future synchronization uses end-to-end encryption and supports complete local export and deletion.
- Product analytics, if ever introduced, are optional, aggregate, and unable to inspect creative content.
- The app must remain useful if every hosted service disappears.

## Accessibility and inclusion

The next generation should target WCAG 2.2 AA as a baseline, not a finishing pass.

- Every creation and collection task is operable by keyboard, touch, switch, and assistive technology.
- Botanical artwork has editable descriptions derived from structured records.
- Text scaling, zoom, reduced motion, high contrast, and color-vision-safe modes preserve the experience.
- Writing support helps users with different ages, languages, and confidence levels without correcting away their voice.
- The interface is localizable, including generated labels, measurements, seasons, and print layouts.
- Educational features avoid presenting invented botany as real scientific or medical information.

## Technical direction

The architecture should grow in layers while preserving the current standalone artifact:

- Move large collections to a versioned IndexedDB repository with transactional migrations and integrity checks.
- Separate flower identity, descriptive record, inheritable traits, art direction, rendered assets, relationships, and publication layout into stable domain models.
- Keep generation deterministic through explicit seeds, engine versions, and migration metadata.
- Run interpretation, simulation, rendering, and export work off the main thread where practical.
- Maintain a dependable Canvas 2D path while allowing richer WebGL/WebGPU or vector renderers as optional capability tiers.
- Treat import as an untrusted-data boundary with previews, limits, validation, and recovery copies.
- Support branchable history so experiments do not overwrite a specimen's accepted form.
- Design optional sync around local ownership rather than making the cloud the source of truth.
- Keep the single-file edition reproducible from the same domain model and rendering engine.

## Delivery horizons

These are capability horizons, not calendar promises.

### Horizon 1: The dependable creative instrument

- IndexedDB storage and verified migration from existing localStorage formats
- automatic recovery snapshots and backup health checks
- faster worker-based interpretation and rendering
- visual studio layers, direct manipulation, compare, and branchable history
- bulk collection tools and resilient search for thousands of specimens
- publication-ready PDF, print, and high-resolution export
- deeper accessibility, localization foundations, and expanded browser tests

### Horizon 2: The living index

- editable taxonomy, families, lineage, and transparent trait inheritance
- cross-pollination and controlled variation
- atlas, biome, flowering-calendar, expedition, and ecology views
- relationships between flowers, pollinators, regions, cultures, and stories
- world-aware suggestions with clear provenance and user-controlled context
- garden and multi-specimen scene composition

### Horizon 3: Shared worlds

- optional end-to-end encrypted synchronization across devices
- invitation-based co-creation with ownership, attribution, history, and conflict resolution
- read-only published volumes and private share links
- documented extension packages for renderers, traits, layouts, and learning activities
- classroom and workshop modes that work without collecting student data

## Measures of success

Success should be evaluated through privacy-respecting usability studies, local diagnostics controlled by the user, and opt-in aggregate signals—not by inspecting creative content.

- A first-time user can create and save a satisfying first flower in under three minutes.
- At least 80% of observed first-time users complete the first-flower journey without assistance.
- Every supported backup passes a lossless export/import round trip for records, relationships, seeds, and editable art state.
- Recovery tests demonstrate no silent overwrite of corrupt or newer-format data.
- Studio controls respond within 100 ms on a representative mid-range device; refined rendering happens without blocking editing.
- A collection of 5,000 specimens remains searchable and browsable without visible interaction lag.
- Core creation and recovery work with the network disabled.
- Keyboard-only and screen-reader usability studies complete every core task without a workaround.
- Print exports meet their promised dimensions, resolution, color handling, and pagination.
- Returning users describe their collection as a world they are cultivating, not merely a set of generated pictures.

## Explicit non-goals

The Flower Index is not intended to become:

- a real-plant identification, diagnostic, gardening, medical, or scientific-authority tool
- a prompt box that hides authorship behind one-click black-box generation
- a mandatory cloud service or account-based subscription shell
- an algorithmic public feed optimized for attention
- a marketplace, speculative asset platform, or artificial-scarcity collection game
- a professional photo editor, general-purpose 3D package, or replacement for specialist illustration tools
- a gamified chore built around streaks, energy limits, or fear of missing out

## Decisions that require explicit product ownership

The following choices should not be smuggled in as implementation details:

- whether the primary launch audience is personal creators, education, or professional worldbuilding
- whether optional AI-assisted interpretation is offered, where it runs, and what data it can access
- whether hosted sync or collaboration has a sustainable business model compatible with local ownership
- whether richer rendering prioritizes botanical realism, storybook illustration, stylization, or multiple selectable modes
- which extension model is safe enough to expose without weakening privacy or portability
- which software and content license governs reuse, contributions, bundled outputs, and extensions

## The decision filter

Before accepting a major feature, ask:

1. Does it help the keeper imagine, understand, cultivate, or preserve their world?
2. Does it strengthen authorship and creative agency?
3. Can it work locally, or degrade honestly when an optional service is unavailable?
4. Is the resulting data portable and recoverable?
5. Does it belong inside the field-guide experience?
6. Can every user reach and understand it?
7. Would we still be proud to include it in a printed Flower Index?

If the answer is repeatedly no, the feature belongs somewhere else.

## Definition of the next generation

The next generation is achieved when The Flower Index is no longer only a beautiful generator and collection. It is a durable creative world: specimens retain identity and lineage, environments shape what grows, collections reveal ecological stories, every important choice remains editable, and the keeper can preserve the whole thing without depending on us.

The product should leave people feeling that they did not ask a machine for a flower. They discovered one—and learned enough about it to know where it belongs.
