# Contributing

Thanks for helping improve The Flower Index.

## Before starting

For substantial behavior or visual changes, open an issue first so the intended experience and scope can be agreed on. Security problems should follow [SECURITY.md](SECURITY.md) instead of being reported publicly.

## Local setup

1. Fork or clone the repository.
2. Install Node.js 24.8 or newer.
3. Run `npm ci`.
4. Serve the repository with a local static server and open `flowerindex.html`.

The app itself has no runtime dependencies. Node packages are development-only and must not be added to the shipped page unless the project deliberately changes architecture.

## Making changes

- Keep the app usable as a standalone static page.
- Preserve local-only data handling unless a change is explicitly designed, documented, and reviewed otherwise.
- Treat all saved and entered text as untrusted input. Prefer `textContent` and DOM construction over HTML injection.
- Maintain keyboard access, visible focus, responsive layouts, dark mode, and reduced-motion behavior.
- Avoid external fonts, scripts, trackers, and other network dependencies.
- Update the README, privacy notes, and changelog when behavior or data handling changes.

## Validation

Run:

```powershell
npm test
```

Then manually verify the affected user flows. A complete smoke pass includes:

- first-run tutorial and dismissal
- keyboard and touch book navigation
- required-field validation
- creating and refining a flower
- persistence after a reload
- editing and two-step deletion
- PNG download
- narrow and wide layouts
- light, dark, and reduced-motion preferences

## Pull requests

Keep each pull request focused. Describe what changed, why it changed, user-visible impact, data or privacy impact, and the checks performed. Do not commit `node_modules`, local editor state, browser profiles, or generated test output.

By contributing, you affirm that you have the right to submit the work. Because this repository currently has no reuse license, maintainers should select a project license before merging outside contributions whose ownership or redistribution terms need to be explicit.
