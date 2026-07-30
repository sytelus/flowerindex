# Data format version 3

Flower Index backups are UTF-8 JSON documents with this envelope:

```json
{
  "app": "the-flower-index",
  "formatVersion": 3,
  "exportedAt": "2026-07-30T00:00:00.000Z",
  "state": {}
}
```

`state` contains the complete portable creative model:

- `version`, `revision`, and `updatedAt` identify the normalized schema and save order.
- `worlds` contains named worlds with descriptions, climate notes, palette hints, and timestamps.
- `activeWorldId` points to the current world.
- `flowers` contains descriptive records, art settings, taxonomy, geography, phenology, genome, lineage, provenance, and expedition membership.
- `relationships` contains directed specimen-to-specimen ecological links.
- `expeditions` contains field journals and their specimen references.
- `publication` contains reusable volume title, subtitle, curator, and notes.
- `settings` and `seenTutorial` contain interface preferences.

## Flower identity and creative state

Every flower has a stable `id`, human-facing `plate`, `worldId`, timestamps, and required `name`, `colors`, and `description`. Optional descriptive fields remain plain text. Structured next-generation fields include:

- `region`, `biome`, `bloomMonths`, `family`, `genus`, `ecologyRole`, and `taxonomyNotes`
- `parentIds` and `generation` for ancestry
- `expeditionIds` for field-work membership
- `genome` for visible inheritable traits and adaptations
- `provenance` for bounded original, revision, branch, and cross-pollination events
- `art` for the deterministic versioned renderer settings and seed

Taxonomy and inferred traits are editable suggestions, not scientific claims.

## Compatibility and limits

The importer accepts versioned envelopes and legacy state objects with a `flowers` array up to 20 MB. Version 1 and 2 flowers migrate into the default world. Backups and primary records with a newer schema version are rejected rather than silently downgraded.

Normalization limits collection size, text length, finite numeric ranges, object depth, array size, tags, references, worlds, relationships, expeditions, genome traits, and every nested renderer setting. It deterministically repairs duplicate IDs and plate numbers, maps flowers with missing worlds to the active world, removes invalid/self/cross-world relationships, reconciles expedition membership, and retains unavailable parent IDs as historical ancestry. Unknown fields are not guaranteed to survive normalization.

Backups are intentionally readable and unencrypted. Treat them as private creative files.
