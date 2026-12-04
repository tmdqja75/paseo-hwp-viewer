/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { HwpDocument, initSync } from "@rhwp/core";

let ready: Promise<void> | undefined;

// The server bundle is eval'd (no import.meta.url / require.resolve), so ask the Paseo CLI where this plugin lives.
// Match on the wasm file rather than the ID, so installs with a custom --id still work.
async function wasmPath() {
  const cli = process.env.PASEO_CLI ?? "paseo";
  const { stdout } = await promisify(execFile)(cli, ["plugin", "ls", "--json"]);
  const plugins = JSON.parse(stdout) as { id: string; path?: string }[];
  const paths = plugins
    .sort((a, b) => Number(b.id === "hwp-viewer") - Number(a.id === "hwp-viewer"))
    .flatMap((p) => (p.path ? [join(p.path, "node_modules/@rhwp/core/rhwp_bg.wasm")] : []));
  const found = paths.find((p) => existsSync(p));
  if (!found) throw new Error("hwp-viewer: rhwp_bg.wasm not found. Was `npm ci` run in the plugin folder?");
  return found;
}

async function load() {
  // rhwp needs a text-width callback; Node has no canvas.
  // ponytail: width estimate (CJK = 1em, other = 0.55em); line breaks may differ slightly from Hancom. Swap in a real canvas lib if layout drift matters.
  (globalThis as Record<string, unknown>).measureTextWidth = (font: string, text: string) => {
    const px = Number.parseFloat(/([\d.]+)px/.exec(font)?.[1] ?? "16");
    let width = 0;
    for (const ch of text) {
      width += /[ᄀ-ᇿ⺀-꓏가-힯豈-﫿＀-￯]/.test(ch) ? px : px * 0.55;
    }
    return width;
  };
  initSync({ module: readFileSync(await wasmPath()) });
}

function init() {
  ready ??= load().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}

export async function renderHwp(bytes: Uint8Array) {
  await init();
  const doc = new HwpDocument(bytes);
  try {
    const pages: string[] = [];
    for (let i = 0; i < doc.pageCount(); i++) pages.push(doc.renderPageSvg(i));
    return { pages };
  } finally {
    doc.free();
  }
}
