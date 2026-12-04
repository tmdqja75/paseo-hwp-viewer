Opens Hangul word processor files (.hwp and .hwpx) in a read-only viewer when you select them in Files.

The daemon renders each page to SVG with the open source rhwp engine (@rhwp/core, WebAssembly, MIT license) and the app shows the pages in a sandboxed document frame. Files are read and rendered on the daemon machine and are not sent anywhere else.

Setup: the daemon machine needs Node.js and npm on its command path, because installation runs `npm ci` to fetch the rhwp engine (about 27 MB) from the npm registry. Requires Paseo 0.18.0 or later.

Limits: viewing only, no editing. Text widths are estimated, so line breaks can differ slightly from Hancom Office. Fonts the document uses that are not installed fall back to similar fonts. The preview works in the desktop and web apps; iOS and Android show a notice instead. Every page is rendered when the file opens, so very long documents take a few seconds.
