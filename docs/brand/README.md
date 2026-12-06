# Meridian brand

The mark is the day drawn as an arch, with the sun at noon at its top: the moment the sun crosses
the meridian. The morning arc is bright (done) and the afternoon arc is faded (still ahead), the way
the app shows progress. Two arcs and one dot, so it stays clear down to 16px.
Colours are the app's own: ink `#0D1B2A`, teal `#3DD6C6`, amber `#FFB627` and light `#EDF1F4`.

| File                     | Use                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| `meridian-mark.svg`      | App icon, favicon, avatars; anywhere square (works at 16px).                              |
| `meridian-logo.svg`      | Mark and name on light backgrounds.                                                       |
| `meridian-logo-dark.svg` | Mark and name on dark backgrounds (adds a faint tile edge).                               |
| `meridian-mark-112.png`  | The mark as PNG for emails (Gmail and Outlook do not show SVG); see `apps/api/src/email`. |

- The name is Bricolage Grotesque Bold (the app's heading font, OFL), converted to outlines, so
  the files need no font installed. Its baseline sits on the arch's feet.
- Keep clear space around the logo of at least a quarter of the mark's height.
- Do not recolour the sun or arc, stretch the files, or set the name in another font.

The installed app's icons are PNGs rendered from the mark (ADR 0025):

| File (in `apps/web`)                 | Use                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| `public/icons/icon-192.png`, `…-512` | The mark as drawn, with its rounded corners, for the manifest.                     |
| `public/icons/icon-maskable-512.png` | A full square with the arch at 80% size, inside the circle Android crops icons to. |
| `src/app/apple-icon.png` (180 px)    | A full square at full size; iPhone rounds the corners itself.                      |
