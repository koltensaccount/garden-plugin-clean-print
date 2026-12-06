# Validation

Version 1.2.0, checked with Node 22 and headless Chromium via Playwright.

## Current test suite (`npm run check` and `npm test`)

- `scripts/check.cjs`: validates `garden-plugin.json`, `package.json` version sync, `screenshot.png`, required docs, declared asset paths, settings schema/defaults, and `node --check` syntax across all JS/CJS files.
- `tests/browser.test.cjs`: verifies presets (`Standard`, `Compact Study Sheet`, `Large Text`), horizontal rule and heading-divider containment inside 12/18/24 mm margins, live preview margin and theme overrides, print preparation/restoration, `Ctrl+P` shortcut, repeated initialization, canvas-page exclusion, missing-navigation fallback, and 1100 px / 390 px responsive layouts.
- `tests/svg-print.test.cjs`: verifies that adaptive SVG `color-scheme` follows the chosen export paper (`light` on white paper, `dark` on dark theme backgrounds) in both the live preview and `@media print`, without double-inverting SVGs matching notebook filename patterns, while leaving screen rendering unchanged.
- `tests/regressions.test.cjs`: verifies collapsed `[!video]` / `[!video-source]` disclosures stay hidden with transparent title backgrounds under `expandCallouts` and `themeBackground`, alpha-blended `rgba()` and `color(srgb ...)` callout contrast and full-page dark paper background, `note-lock` disabled button / protected `@media print` / post-unlock recovery, `Ctrl+Shift+P` passthrough, single preview rebuild per checkbox change, JSON config tag parsing with corrupt `localStorage`, Dark Theme dialog controls, and 320 px touch-target and overflow safety.
- `tests/folio-print.test.cjs`: optional compiled-garden integration test (skipped unless `GARDEN_DIST` and `GARDEN_TEST_PATH` are set) covering themed callouts, white/dark notebook PNG ink adaptation, and unchanged ordinary photographs.

Note: Native OS print dialogs and physical printers cannot be automated by Playwright; browser tests stub `window.print()` and inspect emulated `@media print` and live preview output.

## Garden plugin compatibility

Clean Print is designed to work standalone and alongside the companion Digital Garden reading and security plugins (`heading-folding`, `resizable-panes`, `toc-settings`, `reading-progress`, `theme-toggle`, and `note-lock`):

- Earlier upstream integration against Digital Garden commit `80a33ffa6cb198ecf733e5944b4a60510970e3b0` (registry `ed1b497a4cd584721edf51e7c1a3ef9481229818`) built cleanly with no core source edits and browser-tested all 63 nonempty subsets of the six reading/layout plugins (`heading-folding`, `resizable-panes`, `toc-settings`, `reading-progress`, `theme-toggle`, `clean-print`) at 1800 px, 1100 px, and 390 px.
- Locked-note guard: when `note-lock` marks `document.documentElement` with `dg-note-locked`, Clean Print disables its print button, shortcut, dialog, and print styling until unlocked, then restores title, heading, and theme snapshots after unlock.
- Re-run the full multi-plugin matrix against an updated Digital Garden build before claiming cross-plugin validation for new releases.

## Screenshot

`screenshot.png` is captured from the current v1.2.0 Clean Print modal on a public synthetic demo note showing the two-column layout, themed dark-mode controls, and live layout preview.

## Limits

- Browser tests exercise Chromium/Edge only, not Firefox, Safari/WebKit, or physical touch hardware.
- CSS `@page` page numbering (`Page X of Y`) depends on Chromium 131+ margin-box support; other browsers may omit page numbers.
- Adaptive notebook pixel analysis requires same-origin or CORS-enabled raster images; cross-origin notebook exports fall back to `data-finenotes-theme` markers (defaulting to light-on-dark inversion when `data-finenotes-theme` is not `"light"`).
