import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUASH_MS, dance, dangle, doze, ease, frameRate, listen, pose, squash } from '../src/renderer/pose.mjs';

test('renders fewest frames asleep, never more than 30', () => {
  assert.equal(frameRate({ state: 'follow' }), 30);
  assert.ok(frameRate({ state: 'idle' }) < 30);
  assert.ok(frameRate({ state: 'sleep' }) < frameRate({ state: 'idle' }));
});

test('squashes on touchdown and recovers', () => {
  assert.equal(squash(-1), 1);
  assert.ok(squash(SQUASH_MS / 2) < 0.9);
  assert.equal(squash(SQUASH_MS), 1);
});

test('closes the eyes and drops the head when asleep', () => {
  const awake = pose(1000);
  assert.deepEqual(doze(awake, 0).headTilt, awake.headTilt);
  const asleep = doze(awake, 1);
  assert.ok(asleep.eyeOpen < 0.5);
  assert.ok(asleep.headTilt > awake.headTilt);
});

test('ease approaches the target and ignores zero or negative time', () => {
  assert.equal(ease(0, 1, 0), 0);
  assert.equal(ease(0, 1, -5), 0);
  const v = ease(0, 1, 100);
  assert.ok(v > 0 && v < 1);
});

test('turns and leans toward the direction of travel', () => {
  const right = pose(1000, { travel: 1, facing: 1 });
  const left = pose(1000, { travel: 1, facing: -1 });
  assert.equal(right.yaw, -left.yaw);
  assert.equal(right.lean, -left.lean);
  assert.equal(Math.abs(pose(1000, { travel: 0 }).lean), 0);
});

test('lifts the cape and arms in flight', () => {
  const rest = pose(0, { travel: 0 });
  const fly = pose(0, { travel: 1 });
  assert.ok(fly.capeLift > rest.capeLift);
  assert.ok(fly.armL > rest.armL);
});

test('blinks briefly', () => {
  assert.ok(pose(50).eyeOpen < 1);
  assert.equal(pose(1000).eyeOpen, 1);
});

test('arms go up while being dragged', () => {
  const rest = pose(1000);
  assert.equal(dangle(rest, 0).armL, rest.armL);
  assert.ok(dangle(rest, 1).armL > rest.armL + 0.8);
});

test('listening tips the head and cups a hand to the ear', () => {
  const rest = pose(1000);
  assert.equal(listen(rest, 0).armL, rest.armL);
  const on = listen(rest, 1);
  assert.ok(on.headTilt > rest.headTilt && on.armL > 2);
});

test('listening tips the head and cups a hand to the ear', () => {
  const rest = pose(1000);
  assert.equal(listen(rest, 0).armL, rest.armL);
  const on = listen(rest, 1);
  assert.ok(on.headTilt > rest.headTilt && on.armL > 2);
});

test('dancing leaves a resting pose alone at zero, and moves arms in turn at full', () => {
  const rest = pose(1000);
  assert.deepEqual(dance(rest, 0), rest);
  const a = dance(pose(134), 1); // a quarter of a step in
  const b = dance(pose(134 + 536), 1); // one step later: the arms have swapped
  assert.ok(a.armL > a.armR && b.armL < b.armR);
  assert.ok(a.bob > rest.bob);
  for (let t = 0; t < 4000; t += 97) {
    const d = dance(pose(t), 1);
    assert.ok(d.armL >= 0.8 && d.armL <= 2.5 && d.armR >= 0.8 && d.armR <= 2.5, 'arms stay in a sane range');
    assert.ok(d.bob >= -0.06 && d.bob < 0.4, "stays near the ground");
  }
});

test('a backflip is one full turn that starts and ends upright', async () => {
  const { backflip, pose, FLIP_MS } = await import('../src/renderer/pose.mjs');
  const rest = pose(1000);
  assert.equal(backflip(rest, 0), rest, 'not started');
  assert.equal(backflip(rest, 1), rest, 'finished');
  assert.equal(FLIP_MS > 600 && FLIP_MS < 2000, true);
  let peak = 0;
  let last = 0;
  for (let k = 0.01; k < 1; k += 0.01) {
    const f = backflip(rest, k);
    assert.ok(f.flip >= last - 1e-9, 'only ever turns one way');
    last = f.flip;
    peak = Math.max(peak, f.bob);
    assert.ok(f.flipScale <= 1 && f.flipScale > 0.6, 'shrinks a little, never too much');
    assert.ok(f.squash > 0.6 && f.squash <= 1);
  }
  assert.ok(Math.abs(last - Math.PI * 2) < 0.1, 'a full turn');
  assert.ok(peak > rest.bob + 0.3, 'it jumps');
  const mid = backflip(rest, 0.5);
  assert.ok(Math.abs(mid.flip - Math.PI) < 0.2, 'upside down at the top');
  assert.ok(mid.armL > rest.armL + 1, 'arms tucked');
});
