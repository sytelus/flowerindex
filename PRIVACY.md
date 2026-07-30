# Privacy

The Flower Index is designed as a local-first application. It has no account, analytics, advertising, remote API, or application-controlled upload.

## What is stored

The browser stores:

- saved field notes, optional lore, tags, and favorite status
- generated illustration settings, labels, and random seed
- worlds, regions, biomes, taxonomy, bloom months, ecological roles, relationships, lineages, and expeditions
- internal identifiers, plate numbers, and creation/update timestamps
- theme, sort, favorites filter, and tutorial preferences
- an unfinished field-note or illustration draft, when present

The primary collection uses `localStorage` key `flowerindex.v3` and is mirrored in an IndexedDB database named `flowerindex`. The previous valid primary state is stored under `flowerindex.recovery.v1`; drafts use `flowerindex.draft.v1`. Older `flowerindex.v2` and `flowerindex.v1` collections are read for migration and are not silently deleted.

## Explicit downloads

- **Save image** creates a PNG botanical plate.
- **Download editable backup** creates a JSON file containing the normalized collection and settings.
- **Download this world** creates a smaller JSON backup with one world's records and relationships.
- **Download printable field guide** creates a self-contained HTML volume with embedded plate images.
- **Restore from backup** reads a user-selected JSON file locally, validates its shape, and asks before replacing the current collection.

These files leave the browser only when the user saves, moves, or shares them.

## Important limits

- Local browser data and downloaded backups are not encrypted by this app.
- Scripts served from the same origin may be able to read the same `localStorage` data.
- Opening the file directly and serving it from different hosts or ports can create separate collections.
- Private-browsing sessions may discard data when the session closes.
- Clearing site data or resetting the browser profile can permanently remove the collection.
- The service worker caches only the application shell. It does not upload creative records. IndexedDB and recovery snapshots remain inside the same browser origin.

Do not enter sensitive personal, confidential, or regulated information. If the app is publicly hosted, review every new dependency or integration for changes to these promises.

## Removing data

Use **Remove from the index** to delete one flower after an untimed confirmation. Its ecology links and expedition membership are removed at the same time; lineage descendants keep the unavailable parent identifier as historical ancestry. Discarding a draft removes unfinished work. To remove the entire collection, clear site data for the app's origin. Download a backup first if recovery may be needed.
