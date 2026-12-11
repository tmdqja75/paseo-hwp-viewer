# HWP viewer for Paseo

A [Paseo](https://paseo.sh) plugin that opens `.hwp` and `.hwpx` files from Files in a read-only page viewer, rendered by [rhwp](https://github.com/edwardkim/rhwp).

## Install

```bash
paseo plugin add git:tmdqja75/paseo-hwp-viewer
```

The daemon needs `npm` on its PATH; installation runs `npm ci --omit=dev` to fetch `@rhwp/core`.

## Everyday reader prototype

Open a document at fit width, choose a manual zoom level, or jump to a page using the controls described in [OVERVIEW.md](OVERVIEW.md). The prototype targets the web and desktop web renderer. The changes in this checkout are for local testing.

## Develop

Use Node 22.22 or later in the development worktree.

```bash
npm ci
npm test
npm run typecheck
```

## Rendering

`index.client.tsx` registers the panel for HWP and HWPX. The panel reads the selected file and uses the existing `hwp.render` RPC. The daemon uses rhwp WebAssembly to produce one SVG per page. The reader filters those pages into image sources and lays them out in a React Native ScrollView. Its zoom and page controls work on the client.

The image preview has no selectable text. The renderer estimates text widths, so line breaks may differ from Hancom Office. The static graphics subset can omit document content. Every page is prepared up front.

## License

MIT. rhwp is MIT licensed by Edward Kim.
