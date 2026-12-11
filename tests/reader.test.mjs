import assert from 'node:assert/strict';
import test from 'node:test';
import * as model from '../client/geometry.ts';

test('fit uses available width and manual size survives a narrower panel', () => {
  assert.equal(model.scaleFor(516, 1000, null), 0.5);
  assert.equal(model.scaleFor(1016, 1000, null), 1);
  assert.equal(model.scaleFor(516, 1000, 1.25), 1.25);
});
test('zoom steps stop at 25% and 400%', () => {
  assert.equal(model.stepZoom(0.26, -1), 0.25);
  assert.equal(model.stepZoom(1, 1), 1.25);
  assert.equal(model.stepZoom(4, 1), 4);
});
test('page entry accepts only whole pages within the document', () => {
  for (const invalid of ['', '0', '4', '1.2', '2x', '1e0']) assert.equal(model.pageInput(invalid, 3), null);
  assert.equal(model.pageInput(' 2 ', 3), 2);
});
test('mixed page heights and gaps have deterministic jump and scroll positions', () => {
  const tops = model.pageOffsets([{height:120},{height:250},{height:60}], 0.5);
  assert.deepEqual(tops, [0,68,201]);
  for (const [y,page] of [[0,1],[67,1],[68,2],[200,2],[201,3],[1000,3]]) assert.equal(model.pageAt(tops,y),page);
});
test('zoom keeps the reading position inside the current page', () => {
  const before = model.pageOffsets([{height:120},{height:250},{height:60}], 0.5);
  const after = model.pageOffsets([{height:120},{height:250},{height:60}], 1);
  assert.equal(model.keepPosition(100, before, after, 2), 192);
  assert.equal(model.keepPosition(0, before, after, 2), 0);
});
test('pinch and Ctrl+wheel zoom smoothly, cap a mouse notch, and stay within 25%..400%', () => {
  assert.ok(model.pinchFactor(-4, 0) > 1 && model.pinchFactor(-4, 0) < 1.05);
  assert.ok(model.pinchFactor(4, 0) < 1);
  assert.equal(model.pinchFactor(-100, 0), model.pinchFactor(-1000, 0));
  assert.equal(model.pinchFactor(-3, 1), model.pinchFactor(-48, 0));
  assert.equal(model.clampZoom(9), 4);
  assert.equal(model.clampZoom(0.1), 0.25);
});
test('zooming keeps the document point under the cursor in place', () => {
  const pages = [{height:1000},{height:1000}];
  const before = {tops: model.pageOffsets(pages, 1), scale: 1};
  const after = {tops: model.pageOffsets(pages, 2), scale: 2};
  // 800px viewport, 600px-wide page: at 100% the page is centred (left 100); at 200% the strip is 1216 wide (left 8).
  const next = model.scrollAfterZoom({x: 0, y: 1100}, {x: 400, y: 200}, 800, 600, before, after);
  // Cursor was over page 2, 292px down and 300px across. At 200% page 2 starts at 2008, so that point is at 2008+584 down and 8+600 across.
  assert.deepEqual(next, {x: 8 + 600 - 400, y: 2008 + 584 - 200});
  // Toolbar zoom anchors at the top centre and keeps the old behaviour vertically.
  assert.equal(model.scrollAfterZoom({x: 0, y: 100}, {x: 400, y: 0}, 800, 600, before, after).y, model.keepPosition(100, before.tops, after.tops, 2));
});
