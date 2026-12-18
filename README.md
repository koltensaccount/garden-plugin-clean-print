# Clean Print

Clean Print adds a print dialog with a live layout preview, study-sheet presets, optional theme styling, and CSS page numbers to Digital Garden.

![Clean Print dialog with live layout preview in a Digital Garden](screenshot.png)

## What it does

- **Live layout preview.** Adjust paper size, orientation, margins, and text size and watch the note reflow before opening the browser print dialog.
- **Plain paper by default with optional theme styling.** Clean Print defaults to dark text on white paper. Visitors can opt in to keep theme text colors, fonts, or backgrounds, with contrast fallbacks when text is hard to read.
- **Study-sheet presets and custom sizing.** Choose Standard, Compact Study Sheet, or Large Text, or set custom text sizes from 8 to 18 pt. Toggle note titles, print dates, page numbers, and appended link URLs.
- **Themed callouts, video citations, and notebook exports.** Print output keeps theme callout borders and labels, expands collapsed callouts without changing screen state, replaces `[!video]` and `[!video-source]` callouts with compact source citations, adapts white-ink notebook exports for white paper, and matches adaptive SVG graphics to the paper color.
- **Reversible DOM changes.** Temporary print changes, such as expanded callouts or appended URLs, revert after printing. Clicking Cancel or pressing `Esc` discards unsaved preview changes.

## Installation

### Install in Obsidian

1. In Obsidian, open Settings, go to Digital Garden, then Plugins, then Manage plugins, and choose Browse and install.
2. Until the plugin appears in the community gallery, choose Install from GitHub and enter `koltensaccount/garden-plugin-clean-print`.
3. Save your settings and let Digital Garden rebuild.

This requires a Digital Garden site with plugin support. Installation copies only the plugin files and adds no dependencies to your garden site.

### Manual or local repository install

From a local clone of this repository, copy the plugin into an existing Digital Garden repository:

```sh
npm run install:garden -- /path/to/your/garden
```

This command copies `garden-plugin.json`, `assets/`, `styles/`, and `templates/` into `src/plugins/clean-print/` and preserves existing settings.

## Usage

Click the Print note button in the footer of the left navigation sidebar, or in the bottom-left corner when navigation is hidden. You can also press `Ctrl+P` or `Cmd+P`.

### Print dialog controls

- **Presets.**
  - Standard uses `11 pt` text and `18 mm` margins by default.
  - Compact Study Sheet uses `10 pt` text, tighter line and heading spacing, and `12 mm` margins to fit more content per page.
  - Large Text uses `14 pt` text and `24 mm` margins.
  - Custom activates when you manually change text size or margins.
- **Paper and layout.** Pick `A4` or `Letter`, `Portrait` or `Landscape`, margins of `12 mm`, `18 mm`, or `24 mm`, and text sizes from `8` to `18 pt`.
- **Quick toggles.** Show or hide the note name and page numbers.
- **Advanced options.**
  - Print date adds today's date under the note title.
  - Images includes or hides note images.
  - Expanded callouts opens collapsed callouts in print while keeping them collapsed on screen.
  - Link addresses appends full URLs after external HTTP and HTTPS links.
  - Theme text colors, Theme fonts, and Theme backgrounds each toggle independently. Low-contrast text falls back to readable ink on solid and translucent backgrounds.
  - Heading dividers shows or hides heading bottom borders.

Clicking Print / PDF saves your choices when visitor memory is enabled and opens the browser's print or Save as PDF dialog. Clicking Cancel closes the dialog and restores your previous settings.

### Callouts, videos, SVGs, and notebook exports

- **Themed callouts.** Callout borders, labels, and typography from your garden theme carry into both the preview and print output.
- **Video source citations.** `[!video]` and `[!video-source]` callouts print as `VIDEO SOURCE` citations showing the link title and URL, regardless of the Link addresses or Expanded callouts checkboxes. Interactive embeds, including embedded PDFs, iframes, audio, video, and comment widgets, do not print.
- **Notebook ink adaptation.** Raster notebook exports whose filename or alt text contains `-clip-`, `-page-`, or `.notebook`, or that carry `.finenotes-dark-clip` or `data-finenotes-theme`, are inspected locally so white-ink exports invert onto white paper without changing source files or photographs. Cross-origin images that block canvas pixel reads fall back to `data-finenotes-theme` markers.
- **Adaptive SVGs.** SVG images match the selected paper color, using a light palette on white paper and a dark palette on dark theme backgrounds, without changing screen rendering or double-inverting.

### Printing tips and browser notes

- **Preview versus final PDF.** The live preview shows layout, spacing, and styling continuously, not exact page breaks or page numbers. Check the browser print preview before saving a PDF.
- **Page numbers.** CSS `Page X of Y` numbering requires Chromium 131 or newer in Chrome or Edge. Other browsers may omit page numbers. Turn off Headers and footers in your browser print dialog to prevent duplicate labels.
- **Browser print settings.** Keep scale at `100%`, margins at Default, and match the paper size selected in Clean Print. If you turn on Theme backgrounds, enable Background graphics in the browser print dialog.
- **Custom webfonts.** Cross-origin webfonts may fall back in the preview pane while printing normally in the browser print dialog.

## Plugin settings in Obsidian

Configure defaults in Obsidian under Settings, then Digital Garden, then Plugins, then Clean Print:

| Key | Setting | Options or type | Default |
| --- | --- | --- | --- |
| `includeTitle` | Include note name by default | Boolean | `true` |
| `pageNumbers` | Include page numbers by default | Boolean | `true` |
| `rememberOptions` | Remember visitor print options | Boolean | `true` |
| `defaultPreset` | Default print preset | `"Standard"`, `"Compact Study Sheet"`, `"Large Text"` | `"Standard"` |

When `rememberOptions` is enabled, the browser stores submitted choices locally in `localStorage`. Storage errors do not block printing.

## Compatibility, privacy, and accessibility

- **Locked notes with `note-lock`.** Clean Print disables its print button, print dialog, `Ctrl+P` and `Cmd+P` shortcut, and print styles while a note is locked. Unlocking the note restores normal printing.
- **Collapsed headings with `heading-folding`.** Sections folded on screen print in full while staying folded on screen.
- **Canvas pages.** Clean Print leaves Digital Garden canvas pages unchanged so default browser printing applies.
- **Keyboard and accessibility.** Press `Ctrl+P` or `Cmd+P` to open Clean Print, while `Ctrl+Shift+P` and `Cmd+Shift+P` remain untouched. Press `Esc` to cancel. Controls include focus outlines, accessible labels, touch-sized hit areas, and narrow-screen stacking without altering screen reading preferences.

## Development

Development requires Node.js 22 or newer and an installed Chrome, Edge, or Playwright Chromium browser. Set `CHROME_PATH` to specify a browser binary:

```sh
npm ci
npm run check
npm test
```

`npm run check` validates the manifest, settings, paths, and JavaScript syntax. `npm test` runs Playwright browser tests with `window.print()` stubbed so no operating system print dialog opens. See [VALIDATION.md](VALIDATION.md) for verification details.

## License

MIT, copyright 2026 koltensaccount.
