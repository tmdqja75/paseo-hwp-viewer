import assert from 'node:assert/strict';
import test from 'node:test';
import { previewPage, safePage } from '../client/safe-page.ts';

const ns = 'http://www.w3.org/2000/svg';
const wrap = (body, attrs = '') => `<svg xmlns="${ns}" width="512" height="720" ${attrs}>${body}</svg>`;
const output = input => decodeURIComponent(safePage(input).uri.split(',', 2)[1]);

test('returns image data with the intrinsic dimensions and safely encoded Hangul text and vectors', () => {
  const input = wrap('<defs><clipPath id="body-1"><rect width="10" height="10"/></clipPath></defs><g clip-path="url(#body-1)"><text font-family="&apos;함초롬바탕&apos;,serif">글 &amp; &lt;쪽&gt;</text><path d="M1 2L10 20" stroke="#012345"/></g>');
  const { uri, width, height } = safePage(input);
  assert.equal(width, 512);
  assert.equal(height, 720);
  assert.match(uri, /^data:image\/svg\+xml;charset=utf-8,/);
  for (const expected of ['clip-path="url(#body-1)"', '글 &amp; &lt;쪽&gt;', '함초롬바탕', 'd="M1 2L10 20"', 'stroke="#012345"']) {
    assert.ok(output(input).includes(expected), expected);
  }
});

test('discards unsupported subtrees and every external, inline-resource and CSS-bearing input', () => {
  const dirty = wrap(`<style>@import "fixture.css";</style><image href="fixture.png"/><image href="data:image/svg+xml,fixture"/>
    <a href="#fixture"><text>fixture</text></a><foreignObject><p xmlns="http://www.w3.org/1999/xhtml">fixture</p></foreignObject>
    <script>fixture</script><use href="#fixture"/><g xmlns="urn:fixture"><text>fixture</text></g>
    <text fill="url(fixture)" stroke="u&#114;l(fixture)" style="color:fixture" font-family="url(fixture)" x:fill="fixture" x="fixture" onclick="fixture">keep</text>
    <g clip-path="url(//fixture)"><animate attributeName="href" to="fixture"/></g>`, 'xmlns:x="urn:fixture" xml:base="https://fixture/" onload="fixture"');
  const clean = output(dirty);
  assert.match(clean, /keep/);
  assert.doesNotMatch(clean, /fixture|href|script|image|xmlns:x|onload|onclick|style|foreignObject|animate/);
});

test('rejects invalid XML, declarations, deceptive roots, unbounded or unusable geometry', () => {
  for (const input of [
    '<svg>', wrap('<g></text>'), '<!DOCTYPE svg>' + wrap(''), '<?xml-stylesheet href="fixture"?>' + wrap(''),
    wrap('').replace(ns, 'urn:wrong'), wrap('').replace('512', '1e99'), wrap('').replace('720', '0'),
    wrap('<g>'.repeat(70) + '</g>'.repeat(70)), wrap('<g/>'.repeat(51000)),
  ]) assert.throws(() => safePage(input), /preview/i);
});

test('text markup and clip paths cannot introduce new subtrees or recursive clip references', () => {
  const clean = output(wrap('<text><![CDATA[</text><image/>]]></text><defs><clipPath id="c"><g clip-path="url(#c)"><path d="M0 0"/></g><rect clip-path="url(#c)"/></clipPath></defs>'));
  assert.match(clean, /&lt;image/);
  assert.doesNotMatch(clean, /<image|url\(#c\)/);
});

test('preserves page geometry and Korean glyphs after real HWP and HWPX byte round trips', async () => {
  const { initSync, HwpDocument } = await import('@rhwp/core');
  const { readFileSync } = await import('node:fs');
  const previous = globalThis.measureTextWidth;
  globalThis.measureTextWidth = (_font, text) => text.length * 13;
  initSync({ module: readFileSync(new URL('../node_modules/@rhwp/core/rhwp_bg.wasm', import.meta.url)) });
  const original = HwpDocument.createEmpty();
  try {
    original.createBlankDocument();
    original.insertText(0, 0, 0, '가');
    original.insertPageBreak(0, 0, 1);
    original.insertText(0, 1, 0, '나');
    for (const bytes of [original.exportHwp(), original.exportHwpx()]) {
      const reopened = new HwpDocument(bytes);
      try {
        assert.equal(reopened.pageCount(), 2);
        for (const [index, glyph] of ['가', '나'].entries()) {
          const svg = reopened.renderPageSvg(index);
          const { width, height } = safePage(svg);
          assert.ok(width > 100 && height > width);
          assert.ok(output(svg).includes(glyph));
        }
      } finally {
        reopened.free();
      }
    }
  } finally {
    original.free();
    if (previous === undefined) delete globalThis.measureTextWidth;
    else globalThis.measureTextWidth = previous;
  }
});

test('pages sharing clip IDs each keep their own clip definition', () => {
  const page = y => output(wrap(`<defs><clipPath id="cell-clip-13"><rect y="${y}" width="10" height="10"/></clipPath></defs><g clip-path="url(#cell-clip-13)"><text>칸</text></g>`));
  assert.match(page(5), /<rect y="5"/);
  assert.match(page(500), /<rect y="500"/);
  assert.doesNotMatch(page(500), /y="5"/);
});

test('keeps rhwp glyph width and oblique styling, rejects other values', () => {
  const clean = output(wrap('<text textLength="8.05" lengthAdjust="spacingAndGlyphs" font-style="oblique 18.418deg">a</text><text textLength="1e99" lengthAdjust="x" font-style="oblique url(x)">b</text>'));
  for (const s of ['textLength="8.05"', 'lengthAdjust="spacingAndGlyphs"', 'font-style="oblique 18.418deg"']) assert.ok(clean.includes(s), s);
  assert.doesNotMatch(clean, /1e99|lengthAdjust="x"|url/);
});

test('shapes with an unsupported fill are left unfilled instead of turning black', () => {
  const clean = output(wrap('<rect fill="url(#g)" width="5" height="5"/><path d="M0 0" fill="rgb(1,2,3)" fill-rule="evenodd" clip-rule="x"/><text fill="url(#g)">글</text>'));
  assert.match(clean, /<rect fill="none" width="5" height="5">/);
  assert.match(clean, /<path d="M0 0" fill="none" fill-rule="evenodd">/);
  assert.match(clean, /<text>글<\/text>/);
  assert.doesNotMatch(clean, /url|rgb|clip-rule/);
});

test('a page that cannot be previewed becomes a placeholder of the same size', () => {
  const big = `<svg xmlns="${ns}" width="600" height="800"><!DOCTYPE x></svg>`;
  const page = previewPage(big, 7);
  assert.equal(page.width, 600);
  assert.equal(page.height, 800);
  assert.match(decodeURIComponent(page.uri.split(',', 2)[1]), /Page 7 could not be previewed/);
  const fallback = previewPage('not svg', 2);
  assert.ok(fallback.width > 700 && fallback.height > 1000);
  assert.deepEqual(previewPage(wrap('<text>ok</text>'), 1), safePage(wrap('<text>ok</text>')));
});

test('keeps pictures embedded as base64 rasters and drops every other picture source', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const clean = output(wrap(`<g transform="translate(5 5)"><image x="0" y="0" width="40" height="30" preserveAspectRatio="none" href="${png}"/></g>
    <image href="data:image/svg+xml;base64,PHN2Zy8+"/><image href="https://fixture/a.png"/><image href="data:image/png;base64,a b"/>
    <image xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="${png}"/><image href="${png}" preserveAspectRatio="url(x)" onload="fixture"/>`));
  assert.ok(clean.includes(`<image x="0" y="0" width="40" height="30" preserveAspectRatio="none" href="${png}">`));
  assert.equal(clean.match(/<image/g).length, 2);
  assert.doesNotMatch(clean, /svg\+xml|https|a b|xlink|url\(x\)|onload/);
});

test('pictures inserted by rhwp survive HWP and HWPX round trips', async () => {
  const { initSync, HwpDocument } = await import('@rhwp/core');
  const { readFileSync } = await import('node:fs');
  globalThis.measureTextWidth = (_font, text) => text.length * 10;
  initSync({ module: readFileSync(new URL('../node_modules/@rhwp/core/rhwp_bg.wasm', import.meta.url)) });
  // 1x1 PNG
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
  const doc = HwpDocument.createEmpty();
  try {
    doc.createBlankDocument();
    doc.insertPicture(0, 0, 0, '', png, 3000, 3000, 1, 1, 'png', 'dot');
    for (const bytes of [doc.exportHwp(), doc.exportHwpx()]) {
      const reopened = new HwpDocument(bytes);
      try { assert.match(output(reopened.renderPageSvg(0)), /<image [^>]*href="data:image\/png;base64,/); }
      finally { reopened.free(); }
    }
  } finally {
    doc.free();
    delete globalThis.measureTextWidth;
  }
});
