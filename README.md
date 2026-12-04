# HWP viewer for Paseo

A [Paseo](https://paseo.sh) plugin that opens `.hwp` and `.hwpx` files from Files in a read-only page viewer, rendered by [rhwp](https://github.com/edwardkim/rhwp).

## Install

```bash
paseo plugin add git:tmdqja75/paseo-hwp-viewer
```

The daemon needs `npm` on its PATH; installation runs `npm ci --omit=dev` to fetch `@rhwp/core`.

## Develop

```bash
npm install
npm run typecheck
paseo plugin install "$PWD"
paseo plugin reload hwp-viewer
```

## How it works

- `client/hwp-panel.tsx` registers a file panel for `hwp`/`hwpx`, reads the file bytes and calls the `hwp.render` RPC.
- `server/render.ts` loads the rhwp WebAssembly engine and returns one SVG per page.
- The panel wraps the pages in an HTML page and shows it in `DocumentFrame` (web/desktop only).

Text width is estimated on the server (Node has no canvas), so line breaks may differ slightly from Hancom Office.

## License

MIT. rhwp is MIT licensed by Edward Kim.
