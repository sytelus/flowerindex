# Design QA

## Evidence

- Source visual truth: `C:\Users\shitals\.codex\visualizations\2026\07\30\019fb4de-ad9b-7063-9022-c9e4af9e3647\flowerindex-audit`
- Same-input desktop comparison: `design-qa-artifacts/comparison-v2-saved-book.png`
- Same-input mobile comparison: `design-qa-artifacts/comparison-v2-mobile-book.png`
- Browser-rendered next-generation states:
  - `design-qa-artifacts/implementation-v2-world-garden-1440x1000-viewport.png`
  - `design-qa-artifacts/implementation-v2-calendar-1440x1000.png`
  - `design-qa-artifacts/implementation-v2-world-mobile-390x844-final.png`
- Desktop comparison: 1280 x 900 CSS pixels, device pixel ratio 1; source and implementation are both 1280 x 900 pixels and the combined board is 2560 x 900.
- Mobile book comparison: 390 x 844 CSS pixels, device pixel ratio 1; source and implementation are both 390 x 844 pixels and the combined board is 780 x 844.
- Mobile Living Index check: requested viewport 390 x 844 CSS pixels at device pixel ratio 1; the in-app browser content capture is 375 x 812 pixels after browser-frame exclusion.
- Density normalization: none. Source and implementation are equal-sized within each comparison pair.
- Matched comparison state: dark/system desk, first saved specimen on the left page, empty planting page on the right, and page navigation visible. The implementation intentionally adds its collection toolbar and filters.
- New-state inspection: two-specimen garden, twelve-month bloom calendar, three-generation lineage cabinet, ecology ledger, expedition journal, hybrid detail, and publication desk.

## Full-view comparison

The side-by-side desktop and mobile boards were inspected as combined inputs. The implementation preserves the source's green-black desk, warm cream paper, two-page book geometry, fine rules, gilt accents, moss/petal palette, restrained shadows, serif specimen headings, compact sans-serif metadata, and procedural botanical plate treatment. The added contents, Living Index, backup, search, sort, favorites, world, and publication controls increase density by design but remain visually subordinate to the book.

The new Living Index uses the same paper sheet, typographic hierarchy, line work, pill actions, and rendered botanical plates. It reads as an expanded field-guide apparatus rather than a generic dashboard. At mobile width, the tab strip scrolls to keep the active view centered while hiding its native scrollbar; content remains vertically readable without horizontal page overflow.

## Focused comparison

Separate crops were unnecessary because both combined boards are equal-density native captures and their book headers, plate frames, type, controls, and navigation remain legible. The individual Living Index captures were inspected at native resolution for tab overflow, field-guide cards, calendar cells, lineage rows, and responsive wrapping.

## Required fidelity surfaces

- Fonts and typography: the source serif/sans fallback stacks, italic specimen and section titles, uppercase tracked metadata, weights, wrapping, and line heights are preserved. Living Index labels reuse the same optical hierarchy.
- Spacing and layout rhythm: book proportions, center gutter, page margins, plate frame, radii, borders, and shadow remain aligned. The implementation's toolbar intentionally moves the book lower; mobile still shows the complete specimen card and navigation in the first viewport.
- Colors and tokens: moss, petal, gilt, paper, ink, line, danger, and desk tokens remain unchanged. Active tabs, selected favorites, disabled states, and focus indicators use existing semantic colors.
- Image quality and asset fidelity: the original procedural Canvas 2D renderer remains the only botanical art source. No illustration, decorative asset, logo, or non-standard icon from the target was replaced with a placeholder, handcrafted SVG, emoji image, or CSS drawing.
- Copy and content: world, lineage, ecology, expedition, recovery, and publication copy retains the keeper/field-guide voice and explains local behavior without overstating invented botany.
- Icons and affordances: inherited close/help/navigation/download glyphs remain consistent with the source. New capabilities use explicit text labels, visible active/pressed states, and disabled controls.

## Interaction and accessibility checks

- Exercised onboarding, field-note creation, world/region/biome/month entry, studio interpretation, save, detail, duplicate, favorites, Living Index navigation, calendar, deterministic hybrid cultivation, readable parent provenance, ecological relationship creation, expedition creation, and publication preview.
- Confirmed desktop at 1440 x 1000 and normalized comparison at 1280 x 900; confirmed mobile at requested 390 x 844 and content capture at 375 x 812.
- Confirmed the active mobile Living Index tab is centered, its scrollbar is visually hidden, and the lineage rows wrap without horizontal page overflow.
- Confirmed keyboard-semantic buttons, labeled selects/inputs, dialog focus handling, structured detail records, canvas descriptions, and reduced-motion/theme rules remain present.
- Checked browser console warnings and errors after the final flows: none.
- Automated verification: 26 unit tests and 5 end-to-end journeys pass, including serious/critical accessibility checks, page/console error monitoring, and a standalone-edition smoke test.

## Comparison history

### Existing baseline passes

- Fixed the Vite direct-CSS preview regression, empty form values appearing as `undefined`, and a mobile book viewport regression. The earlier comparison board and captures remain in `design-qa-artifacts/`.

### Next-generation pass 1

- [P2] Mobile Living Index exposed a native horizontal scrollbar and could clip the active tab at the right edge.
  - Fix: hide native scrollbars across supported engines and center the current tab after every Living Index render.
  - Post-fix evidence: `implementation-v2-world-mobile-390x844-final.png`; computed `scrollbar-width` is `none`, the Lineage tab is centered, and no horizontal page overflow is visible.
- [P2] Cross-pollinating closely related/duplicated parents repeated identical bloom and pollinator prose.
  - Fix: deduplicate inherited text before composing the hybrid record.
  - Post-fix evidence: deterministic domain test now asserts the duplicate values collapse to one phrase.
- [P2] The phrase reader interpreted “thornless” as “thorned.”
  - Fix: add explicit negation handling for thornless, spineless, prickleless, and barbless descriptions.
  - Post-fix evidence: a unit regression test confirms the trait and interpretation note remain false.

### Next-generation pass 2

- Rebuilt the standalone artifact and the equal-size comparison boards after the fixes.
- Rechecked the desktop book, desktop Living Index, bloom calendar, and final mobile lineage state.
- No actionable P0, P1, or P2 visual, responsive, interaction, content, asset, or accessibility differences remain.
- Accepted intentional differences: the expanded product requires additional collection controls and alternate views; these use the established field-book system rather than matching the earlier, smaller feature set pixel-for-pixel.

## Follow-up polish

- [P3] A future icon-library pass can replace the remaining inherited text glyphs as part of a broader icon-system decision.
- [P3] Very small gardens naturally leave open paper space; future garden composition can use that space when freeform scene arrangement is implemented.

final result: passed
