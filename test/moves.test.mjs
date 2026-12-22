import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { QUIRK_EVERY_MS, WAVE_MS, envelope, gestureAt, pose } from '../src/renderer/pose.mjs';
import { MOVES, applyGesture } from '../src/renderer/moves.mjs';

const HEROES = createRequire(import.meta.url)('../src/heroes.js');

test('waves first, then rests, then plays the quirk, and repeats', () => {
  assert.equal(gestureAt(100, 100).name, 'wave');
  assert.equal(gestureAt(100 + WAVE_MS + 10, 100), null);
  const quirk = 100 + WAVE_MS + QUIRK_EVERY_MS - 10;
  assert.equal(gestureAt(quirk, 100).name, 'quirk');
  assert.equal(gestureAt(quirk + QUIRK_EVERY_MS, 100).name, 'quirk');
  assert.equal(gestureAt(50, 100), null);
});

test('gestures fade in and out', () => {
  assert.equal(envelope(0), 0);
  assert.equal(envelope(0.5), 1);
  assert.equal(envelope(1), 0);
});

test('every tray hero has its own wave and quirk', () => {
  assert.deepEqual(Object.keys(MOVES), HEROES.ORIGINALS.map((h) => h.id));
  for (const name of ['wave', 'quirk']) {
    const looks = HEROES.ORIGINALS.map((h) => JSON.stringify(
      applyGesture(pose(1000), h.id, { name, p: 0.3 })));
    assert.equal(new Set(looks).size, HEROES.ORIGINALS.length, `${name}s should differ`);
  }
});

test('a gesture does not change the pose it was given', () => {
  const rest = pose(1000);
  const copy = { ...rest };
  applyGesture(rest, 'comet', { name: 'wave', p: 0.5 });
  assert.deepEqual(rest, copy);
});

test('the wave lasts as long in the renderer as in the state machine', () => {
  assert.equal(createRequire(import.meta.url)('../src/state.js').WAVE_MS, WAVE_MS);
});
