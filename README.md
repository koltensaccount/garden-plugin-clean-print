# Clean Print

Print-ready study sheets and PDFs for your Digital Garden, with a live layout preview, readable presets, optional theme styling, and page numbers.

![Clean Print dialog with live layout preview in a Digital Garden](screenshot.png)

## What It Does

- **Live layout preview:** Adjust paper size, orientation, margins, and text size while seeing how your note reflows before opening the browser print dialog.
- **Readable defaults, optional theme fidelity:** Prints dark text on clean white paper by default, or lets visitors preserve your theme colors, fonts, and backgrounds (with automatic readability contrast checks).
- **Study-ready formatting:** Includes three presets (`Standard`, `Compact Study Sheet`, `Large Text`) plus custom sizing (`8-18 pt`), optional note titles, print dates, page numbers, and external link URLs.
- **Preserves themed callouts and visuals:** Keeps your theme callout borders and labels intact, expands collapsed callouts for print without altering the page on screen, turns `[!video]` and `[!video-source]` callouts into compact source citations with their URLs, adapts white-ink notebook exports for white paper, and matches adaptive SVG graphics to the selected paper color.
- **Non-destructive:** Temporary print changes (such as expanded callouts or appended link URLs) are undone after printing, and clicking **Cancel** or pressing `Esc` discards unsaved preview tweaks.

## Installation

### In Obsidian (recommended)

1. Open **Settings > Digital Garden > Plugins > Manage plugins > Browse & install**.
2. Until listed in the community gallery, choose **Install from GitHub** and enter `koltensaccount/garden-plugin-clean-print`.
3. Save settings and let your Digital Garden rebuild.

A Digital Garden site with current plugin support is required. Installation copies only the plugin files and requires no extra dependencies on your garden site.

### Manual or local repository install

From a local clone of this repository, copy the plugin directly into an existing Digital Garden repo:

```sh
npm run install:garden -- /path/to/your/garden
```

This copies `garden-plugin.json`, `assets/`, `styles/`, and `templates/` into `src/plugins/clean-print/` while keeping any existing settings intact.

## Usage

Click the **Print note** button in the bottom footer of the left navigation sidebar (or in the bottom-left corner when navigation is hidden), or press `Ctrl+P` / `Cmd+P`.

### Print Dialog Controls

- **Preset:**
  - **Standard:** `11 pt` text, `18 mm` margins (default)
  - **Compact Study Sheet:** `10 pt` text, tighter line and heading spacing, `12 mm` margins to fit more content per page
  - **Large Text:** `14 pt` text, `24 mm` margins
  - **Custom:** Selected automatically when you adjust text size or margins manually
- **Paper & Layout:** Choose `A4` or `Letter`, `Portrait` or `Landscape`, `12 mm` / `18 mm` / `24 mm` margins, and `8-18 pt` text size.
- **Quick toggles:** Show or hide the **Note name** and **Page numbers**.
- **Advanced options:**
  - **Print date:** Adds today's date under the note title.
  - **Images:** Includes or hides note images.
  - **Expanded callouts:** Expands collapsed callouts in print while leaving them collapsed on screen.
  - **Link addresses:** Appends full URLs after external HTTP/HTTPS links.
  - **Theme text colors / Theme fonts / Theme backgrounds:** Independently keep your theme text colors, fonts, or backgrounds instead of plain black-on-white. Low-contrast text automatically falls back to readable ink against solid and translucent backgrounds.
  - **Heading dividers:** Shows or hides heading bottom borders.

Clicking **Print / PDF** saves your choices (when visitor memory is enabled) and opens your browser's native print or Save as PDF dialog. Clicking **Cancel** closes the modal and restores your previous settings.

### Callouts, Videos, SVGs, and Notebook Exports

- **Themed callouts:** Callout borders, labels, and typography from your garden theme carry over into both the preview and print output.
- **Video source citations:** `[!video]` and `[!video-source]` callouts print as compact `VIDEO SOURCE` citations showing the link title and URL, hiding video players and inner body content regardless of the **Link addresses** or **Expanded callouts** checkboxes. Interactive embeds (such as embedded PDFs, iframes, audio, video, and comment widgets) are omitted from print.
- **Notebook ink adaptation:** Handwritten raster notebook exports whose filename or alt text includes `-clip-`, `-page-`, or `.notebook` (or marked with `.finenotes-dark-clip` / `data-finenotes-theme`) are checked locally so white-ink exports invert cleanly onto white paper without modifying source files or ordinary photographs. Cross-origin images that block canvas pixel inspection fall back to `data-finenotes-theme` markers.
- **Adaptive SVGs:** SVG images automatically match the selected export paper (light palette on white paper, dark palette when using a dark theme background) without changing how they look on screen and without double-inverting.

### Printing Tips & Browser Notes

- **Live preview vs. final PDF:** The preview shows continuous layout, spacing, and styling, not exact page breaks or page numbers. Always check the browser print preview before saving a PDF.
- **Page numbers:** CSS page numbering (`Page X of Y`) requires Chromium 131+ (Chrome or Edge); other browsers may omit page numbers. Turn off **Headers and footers** in your browser print dialog to avoid duplicates.
- **Browser print dialog settings:** Keep scale at `100%`, margins at **Default**, and match the paper size selected in Clean Print. If you enable **Theme backgrounds**, make sure **Background graphics** is enabled in your browser print dialog.
- **Custom webfonts:** Cross-origin webfonts may fall back in the preview pane while printing normally in the native browser print dialog.

## Plugin Settings (Obsidian)

Configure defaults in **Settings > Digital Garden > Plugins > Clean Print**:

| Key | Setting | Options / Type | Default |
| --- | --- | --- | --- |
| `includeTitle` | Include note name by default | Boolean | `true` |
| `pageNumbers` | Include page numbers by default | Boolean | `true` |
| `rememberOptions` | Remember visitor print options | Boolean | `true` |
| `defaultPreset` | Default print preset | `"Standard"`, `"Compact Study Sheet"`, `"Large Text"` | `"Standard"` |

When `rememberOptions` is enabled, a visitor's submitted choices are stored locally in their browser (`localStorage`). Storage errors fail gracefully without blocking printing.

## Compatibility, Privacy & Accessibility

- **Locked notes (`note-lock`):** Clean Print disables its print button, print dialog, `Ctrl+P` / `Cmd+P` shortcut, and print styling while a note is locked. Unlocking the note automatically restores normal printing.
- **Collapsed headings (`heading-folding`):** Sections collapsed on screen automatically print in full without changing their collapsed state on screen.
- **Canvas pages:** Clean Print leaves Digital Garden canvas pages untouched so default browser behavior applies.
- **Keyboard & accessibility:** Supports `Ctrl+P` / `Cmd+P` to open (leaving `Ctrl+Shift+P` / `Cmd+Shift+P` untouched), `Esc` to cancel, consistent focus outlines, accessible labels, touch-friendly controls, and responsive stacking on narrow screens without affecting your screen reading preferences.

## Development

Requires Node.js 22+ and an installed Chrome, Edge, or Playwright Chromium browser (override binary lookup with `CHROME_PATH`):

```sh
npm ci
npm run check
npm test
```

`npm run check` validates the manifest, settings, paths, and JavaScript syntax. `npm test` runs Playwright browser tests (`window.print()` is stubbed so no OS print dialog opens). See [VALIDATION.md](VALIDATION.md) for current verification details.

## License

MIT, copyright 2026 koltensaccount.
