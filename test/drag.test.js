'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DRAG_THRESHOLD, startDrag, dragTo } = require('../src/drag');

const size = { width: 160, height: 180 };
const area = { x: 0, y: 25, width: 1512, height: 920 };
const pos = { x: 500, y: 500 };
const press = { x: 560, y: 570 };

test('a press that barely moves is a click and does not move the buddy', () => {
  const r = dragTo(startDrag(press, pos), { x: press.x + DRAG_THRESHOLD - 1, y: press.y }, pos, size, area);
  assert.equal(r.drag.moved, false);
  assert.deepEqual(r.pos, pos);
});

test('dragging keeps the grabbed point under the cursor', () => {
  const r = dragTo(startDrag(press, pos), { x: 760, y: 470 }, pos, size, area);
  assert.equal(r.drag.moved, true);
  assert.deepEqual(r.pos, { x: 700, y: 400 });
});

test('once dragging, returning to the start is still a drag', () => {
  const far = dragTo(startDrag(press, pos), { x: 800, y: 570 }, pos, size, area);
  assert.equal(dragTo(far.drag, press, far.pos, size, area).drag.moved, true);
});

test('cannot be dragged off the screen, including a monitor to the left', () => {
  const drag = startDrag(press, pos);
  assert.deepEqual(dragTo(drag, { x: 5000, y: 5000 }, pos, size, area).pos, { x: 1352, y: 765 });
  const left = { x: -1920, y: 0, width: 1920, height: 1040 };
  assert.deepEqual(dragTo(drag, { x: -5000, y: -50 }, pos, size, left).pos, { x: -1920, y: 0 });
});

test('two quick clicks make a double-click, slow or lone ones do not', () => {
  const { isDoubleClick } = require('../src/drag');
  assert.equal(isDoubleClick(1000, 1300), true);
  assert.equal(isDoubleClick(1000, 1500), false);
  assert.equal(isDoubleClick(0, 100), false);
});
