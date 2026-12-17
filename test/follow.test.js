'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { OFFSET, bubblePosition, clampToArea, homePosition, landingPosition, targetFor, step } = require('../src/follow');

const size = { width: 160, height: 180 };
const primary = { x: 0, y: 25, width: 1512, height: 920 };
const left = { x: -1920, y: 0, width: 1920, height: 1040 };

test('sits below and right of the cursor when there is room', () => {
  assert.deepEqual(targetFor({ x: 100, y: 100 }, size, primary),
    { x: 100 + OFFSET.x, y: 100 + OFFSET.y });
});

test('flips to the left of the cursor at the right edge', () => {
  assert.equal(targetFor({ x: 1500, y: 100 }, size, primary).x, 1500 - OFFSET.x - size.width);
});

test('stays above the Dock or taskbar', () => {
  assert.equal(targetFor({ x: 100, y: 944 }, size, primary).y, 25 + 920 - 180);
});

test('works on a display with negative coordinates', () => {
  assert.deepEqual(targetFor({ x: -1920, y: 0 }, size, left), { x: -1896, y: 16 });
});

test('clamps to the origin when the area is smaller than the window', () => {
  assert.deepEqual(clampToArea({ x: 500, y: 500 }, size, { x: 0, y: 0, width: 100, height: 100 }),
    { x: 0, y: 0 });
});

test('step moves toward the target, never past it, then snaps', () => {
  const target = { x: 100, y: 0 };
  let pos = { x: 0, y: 0 };
  const first = step(pos, target, 33);
  assert.ok(first.x > 0 && first.x < 100);
  for (let i = 0; i < 100; i++) pos = step(pos, target, 33);
  assert.deepEqual(pos, target);
});

test('step does not move when no time has passed', () => {
  assert.deepEqual(step({ x: 0, y: 0 }, { x: 100, y: 100 }, 0), { x: 0, y: 0 });
});

test('parks at the bottom right, above the Dock or taskbar', () => {
  assert.deepEqual(homePosition(size, primary),
    { x: 1512 - size.width - OFFSET.x, y: 25 + 920 - size.height });
});

test('lands straight down on the Dock or taskbar', () => {
  assert.deepEqual(landingPosition({ x: 300, y: 100 }, size, primary), { x: 300, y: 765 });
  assert.equal(landingPosition({ x: -500, y: 10 }, size, left).y, 860);
});

test('puts the bubble above the buddy, or below it at the top of the screen', () => {
  const bubble = { width: 220, height: 100 };
  const window_ = { x: 600, y: 500, ...size };
  assert.deepEqual(bubblePosition(window_, bubble, primary), { x: 570, y: 400, below: false });
  assert.equal(bubblePosition({ ...window_, y: 30 }, bubble, primary).below, true);
  assert.equal(bubblePosition({ ...window_, x: 1352 }, bubble, primary).x, 1512 - 220);
});
