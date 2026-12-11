// Run with Node 22+, local playwright-core, a Chromium executable, and the
// matching Paseo app-dist Metro bundle (see docs/browser-verification.md).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import { initSync, HwpDocument } from '@rhwp/core';

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL('../', import.meta.url));

function fixturePages() {
  globalThis.measureTextWidth = (_font, text) => text.length * 10;
  initSync({ module: fs.readFileSync(path.join(repo, 'node_modules/@rhwp/core/rhwp_bg.wasm')) });
  const model = HwpDocument.createEmpty();
  try {
    model.createBlankDocument();
    model.insertText(0, 0, 0, '첫 페이지');
    model.insertPageBreak(0, 0, 5);
    model.insertText(0, 1, 0, '둘째 페이지');
    const hwpx = model.exportHwpx();
    model.insertPageBreak(0, 1, 6);
    model.insertText(0, 2, 0, '셋째 페이지');
    return { 'doc.hwp': Array.from(model.exportHwp()), 'doc.hwpx': Array.from(hwpx) };
  } finally {
    model.free();
  }
}

function panelModules() {
  const modules = [];
  for (const dir of ['client', 'shared']) {
    for (const name of fs.readdirSync(path.join(repo, dir)).filter(name => /\.tsx?$/.test(name))) {
      const key = dir + '/' + name.replace(/\.tsx?$/, '');
      const { outputText } = ts.transpileModule(fs.readFileSync(path.join(repo, dir, name), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
      });
      modules.push(JSON.stringify(key) + ': function(require,exports){' + outputText + '}');
    }
  }
  // safe-page.ts imports saxes; ship it and its xmlchars dependencies as CommonJS modules.
  for (const key of ['saxes', 'xmlchars/xml/1.0/ed5', 'xmlchars/xml/1.1/ed2', 'xmlchars/xmlns/1.0/ed3']) {
    const file = path.join(repo, 'node_modules', key === 'saxes' ? 'saxes/saxes.js' : key + '.js');
    modules.push(JSON.stringify(key) + ': function(require,exports){' + fs.readFileSync(file, 'utf8') + '\n}');
  }
  return 'window.panelModules = {' + modules.join(',') + '}';
}

test('real RN Web page geometry, keyboard navigation, zoom and document lifecycle', async () => {
  const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
  const bundle = fs.readFileSync(process.env.PASEO_WEB_BUNDLE, 'utf8');
  // Keep Metro definitions only. Never execute Paseo's startup modules or connect to a daemon.
  const footer = /(?:\n__r\(\d+\);)+\s*$/;
  assert.match(bundle, footer);
  const hostDefinitions = bundle.replace(footer, '');
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN, headless: true, args: ['--disable-background-networking'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 720, height: 550 }, offline: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(4000);
    const files = fixturePages();
    await page.exposeFunction('renderFixture', data => {
      if (data.length < 10) throw Error('Fixture render failed');
      const doc = new HwpDocument(Uint8Array.from(data));
      try { return {pages: Array.from({length: doc.pageCount()}, (_, i) => doc.renderPageSvg(i))}; }
      finally { doc.free(); }
    });
    await page.setContent('<style>*{box-sizing:border-box}body{margin:0}#root{display:flex;flex-direction:column;height:100vh}</style><main id="root"></main>');
    await page.addScriptTag({ content: hostDefinitions });
    await page.addScriptTag({ content: panelModules() });
    await page.evaluate(files => {
      // Module IDs are pinned to the app bundle recorded in the verification notes.
      const React = __r(35), ReactDOM = __r(87), RN = __r(438), Query = __r(946);
      const create = React.createElement;
      const root = ReactDOM.createRoot(document.querySelector('#root'));
      const client = new Query.QueryClient({defaultOptions:{queries:{retry:false}}});
      const bytes = Object.fromEntries(Object.entries(files).map(([name,f]) => [name,Uint8Array.from(f)]));
      bytes['bad.hwp'] = new Uint8Array([1]);
      let state;
      window.renderCalls = 0;
      const useRpc = () => async data => {
        window.renderCalls++;
        return window.renderFixture(Array.from(data));
      };
      const mocks = {
        react: React, 'react/jsx-runtime': __r(329), 'react-native': RN,
        '@tanstack/react-query': Query, '@getpaseo/plugin/client': {useFileBytes: () => state, useRpc},
        '@getpaseo/plugin/client/ui': {Loading: () => create('span',{'data-testid':'loading'},'Loading')},
        'shared/hwp': {renderHwpRpc: {}},
      };
      function load(key) {
        if (key in mocks) return mocks[key];
        const exports = {};
        mocks[key] = exports;
        const resolve = dep => dep.startsWith('.') ? new URL(dep,'https://test.invalid/'+key).pathname.slice(1) : dep;
        window.panelModules[key](dep => load(resolve(dep)), exports);
        return exports;
      }
      const {HwpPanel} = load('client/hwp-panel');
      window.showFile = (path,status='ready',platform='web') => {
        state = {status,bytes:bytes[path],error:Error('Fixture read failed')};
        root.render(create(Query.QueryClientProvider,{client},create(HwpPanel,{
          file:{path}, layout:{platform}, theme:{colors:{foreground:'#123',foregroundMuted:'#555',statusDanger:'#b00'}},
        })));
      };
      window.unmountReader = () => root.unmount();
      window.showFile('doc.hwp');
    }, files);
    const number = page.getByLabel('Page number', {exact:true});
    const image = page.getByLabel('Page 1', {exact:true}).first();
    const button = name => page.getByRole('button',{name,exact:true});
    const pageIs = n => page.waitForFunction(n => document.querySelector('[aria-label="Page number"]')?.value === String(n), n);
    const width = () => image.evaluate(el => el.getBoundingClientRect().width);
    await pageIs(1);
    await image.waitFor();
    // v0.1.0 inlined every page into one document, so clip IDs collided across pages.
    assert.equal(await page.locator('svg, clipPath').count(), 0);
    for (const n of [1, 2, 3]) {
      assert.match(await page.getByLabel('Page ' + n, {exact:true}).first().evaluate(el => el.outerHTML), /data:image\/svg\+xml/);
    }
    const startWidth = await width();
    assert.ok(startWidth > 650 && startWidth < 720);
    await button('Next page').click();
    await pageIs(2);
    await number.fill('3');
    await number.press('Enter');
    await pageIs(3);
    assert.ok(await button('Next page').isDisabled());
    await number.fill('42');
    await number.press('Enter');
    await pageIs(3);
    await button('Previous page').click();
    await pageIs(2);
    await image.evaluate(el => {
      let ancestor = el.parentElement;
      while (ancestor && ancestor.scrollHeight <= ancestor.clientHeight + 1) ancestor = ancestor.parentElement;
      if (!ancestor) throw Error('Missing vertical scrollport');
      ancestor.scrollTop = 0;
    });
    await pageIs(1);
    await page.setViewportSize({width:360,height:550});
    await page.waitForFunction(() => document.querySelector('[aria-label="Page 1"]').getBoundingClientRect().width < 360);
    await button('Actual size').click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Page 1"]').getBoundingClientRect().width > 790);
    const manualWidth = await width();
    await page.setViewportSize({width:540,height:550});
    await button('Zoom in').click();
    assert.ok(await width() > manualWidth + 100);
    await button('Zoom out').click();
    assert.ok(Math.abs(await width() - manualWidth) < 1);
    await button('Fit width').click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Page 1"]').getBoundingClientRect().width < 540);
    await checkPinch(page);
    assert.equal(await page.evaluate(() => window.renderCalls), 1);
    const {checkLifecycle} = await import('./panel-browser.mjs');
    await checkLifecycle(page,assert);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

// Trackpad pinch: Chromium (macOS and Windows) sends ctrlKey wheel events, Safari sends gesture events.
async function checkPinch(page) {
  await page.setViewportSize({width:720,height:550});
  await page.getByRole('button',{name:'Actual size',exact:true}).click();
  const percent = () => page.evaluate(() => Number.parseInt([...document.querySelectorAll('div, span')]
    .find(el => !el.children.length && /^\d+%$/.test(el.textContent) && !el.closest('[role="button"]')).textContent));
  const spot = () => page.evaluate(() => {
    const scroller = [...document.querySelectorAll('*')].find(el => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible');
    const box = scroller.getBoundingClientRect();
    const x = box.left + box.width * 0.6, y = box.top + box.height * 0.6;
    const pageEl = document.elementFromPoint(x, y).closest('[aria-label^="Page "]');
    const r = pageEl.getBoundingClientRect();
    return {x, y, label: pageEl.getAttribute('aria-label'), fx: (x - r.left) / r.width, fy: (y - r.top) / r.height};
  });
  const send = (type, init) => page.evaluate(([type, init]) => {
    const scroller = [...document.querySelectorAll('*')].find(el => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible');
    const box = scroller.getBoundingClientRect();
    const position = {clientX: box.left + box.width * 0.6, clientY: box.top + box.height * 0.6, bubbles: true, cancelable: true};
    const event = type === 'wheel' ? new WheelEvent('wheel', {...position, ...init}) : Object.assign(new MouseEvent(type, position), init);
    scroller.dispatchEvent(event);
    return event.defaultPrevented;
  }, [type, init]);
  const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

  assert.equal(await percent(), 100);
  await page.evaluate(() => {
    const scroller = [...document.querySelectorAll('*')].find(el => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'visible');
    scroller.scrollTop = 300;
  });
  await settle();
  const before = await spot();
  for (let i = 0; i < 5; i++) assert.equal(await send('wheel', {deltaY: -10, ctrlKey: true}), true);
  await settle();
  const zoomed = await percent();
  assert.ok(zoomed > 140 && zoomed < 175, String(zoomed));
  const after = await spot();
  assert.equal(after.label, before.label);
  assert.ok(Math.abs(after.fx - before.fx) < 0.02 && Math.abs(after.fy - before.fy) < 0.02, JSON.stringify({before, after}));

  // An ordinary scroll still scrolls and does not zoom.
  assert.equal(await send('wheel', {deltaY: -10}), false);
  await settle();
  assert.equal(await percent(), zoomed);

  assert.equal(await send('gesturestart', {scale: 1}), true);
  assert.equal(await send('gesturechange', {scale: 0.5}), true);
  await settle();
  assert.ok(Math.abs(await percent() - zoomed / 2) <= 1);
  await page.getByRole('button',{name:'Fit width',exact:true}).click();
}
