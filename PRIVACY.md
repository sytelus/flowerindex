# Privacy

The Flower Index is designed as a local-only application.

## What is stored

When a flower is pressed into the book, the app stores:

- the required field notes and optional lore entered by the user
- the generated illustration settings, labels, and random seed
- an internal entry identifier, plate number, and creation timestamp
- whether the first-run tutorial has been dismissed

The complete state is serialized to browser `localStorage` under `flowerindex.v1`.

## Where it goes

The application contains no analytics, advertising, accounts, server API, or network request code. Entries stay in the browser profile and origin where they were created. PNG export creates a local download selected by the user.

## Important limits

- Browser storage is not encrypted by this app. Someone with access to the browser profile—or scripts running on the same origin—may be able to read it.
- Storage is isolated by origin. Opening the file directly and serving it from `localhost`, different ports, or different hostnames can produce separate collections.
- Private-browsing sessions may discard data when the session closes.
- Clearing site data or resetting the browser profile can permanently remove the collection.
- The app currently has no backup, restore, or editable-record export. A downloaded PNG is an image, not a restorable flower record.

Do not enter sensitive personal, confidential, or regulated information. If the app is hosted publicly, review every new dependency or integration for changes to these promises and update this document before deployment.

## Removing data

Use **Remove from the index** on an individual flower and confirm the second prompt. To remove the entire collection, clear site data for the origin in the browser. Both operations are destructive unless the browser or device has an independent backup.
