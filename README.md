# The Flower Index

The Flower Index is a private, browser-local book for inventing flowers. Describe a flower in words, let the built-in reader turn those notes into a procedural botanical plate, refine the result, and press it into a browsable collection.

The entire application lives in [`flowerindex.html`](flowerindex.html). It has no runtime dependencies, backend, accounts, analytics, or network requests.

## Features

- Guided field notes for habitat, bloom season, care, lore, and a free-form description
- A local phrase reader that recognizes colors, petal shapes, markings, textures, stems, leaves, glow, and related traits
- Procedural canvas rendering with editable petals, colors, finish, stem, leaves, labels, and viewing angle
- Responsive one- or two-page book navigation, keyboard controls, and touch swiping
- Light and dark color schemes plus reduced-motion support
- Browser-local persistence and PNG export

## Run it

No build step is required. Either open `flowerindex.html` directly or serve the repository with any static file server. Serving it is recommended because browser storage is scoped consistently to the local origin.

For example, with Python installed:

```powershell
python -m http.server 8000
```

Then visit [http://localhost:8000/flowerindex.html](http://localhost:8000/flowerindex.html).

## Use it

1. Open the book and select its empty final page.
2. Complete the required field notes and any optional lore.
3. Select **Grow the illustration**.
4. Adjust the generated flower in the illustration studio.
5. Select **Press it into the book** to save the entry.
6. Open a saved plate to edit, remove, or export it as a PNG.

Entries are not saved while they are still in the form or studio. They are saved only when pressed into the book.

## Data and privacy

The application stores its state as JSON in the current browser profile's `localStorage` under the key `flowerindex.v1`. It does not transmit entries anywhere. Data is not encrypted, does not sync between browsers or devices, and can be read by other code served from the same origin.

Clearing site data, using a temporary/private browser session, or changing origins can make the collection unavailable. The current app exports individual plates as PNG images but does not yet back up or restore the underlying editable records. See [PRIVACY.md](PRIVACY.md) for the complete data-handling notes.

## Browser support

The app targets current desktop and mobile browsers with JavaScript, Canvas 2D, `localStorage`, `requestAnimationFrame`, and PNG download support. A browser may block storage or downloads in restrictive modes; the app reports those failures when it can.

## Development

Runtime code remains framework-free and embedded in `flowerindex.html`. Node.js is used only for repository checks.

Requirements:

- Node.js 24.8 or newer
- npm 11 or newer

Install and validate:

```powershell
npm ci
npm test
```

`npm test` validates the HTML and parses the embedded JavaScript without executing it. For interaction changes, also exercise the creation, editing, deletion, reload-persistence, responsive navigation, and PNG-download flows in a browser.

## Project structure

```text
flowerindex.html             Application markup, styles, reader, renderer, and UI
scripts/check-inline-script.mjs
                             Embedded-JavaScript syntax check
.github/workflows/validate.yml
                             Continuous validation
```

Contributor guidance is in [CONTRIBUTING.md](CONTRIBUTING.md), security reporting is in [SECURITY.md](SECURITY.md), and notable changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Known limitations

- Collections are tied to one browser profile and origin.
- There is no editable-data import/export or automatic backup.
- The description reader is deterministic keyword-and-phrase interpretation, not a language model.
- Canvas illustrations do not provide the semantic detail of the surrounding text record to assistive technology.

## License

No license has been granted for this repository. Copyright remains with the repository owner. Add an explicit license before distributing derivatives or accepting contributions that require licensed reuse.
