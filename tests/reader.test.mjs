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
