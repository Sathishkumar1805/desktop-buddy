import test from 'node:test';
import assert from 'node:assert/strict';
import { ease, frameRate, pose } from '../src/renderer/pose.mjs';

test('renders fewer frames when still, never more than 30', () => {
  assert.equal(frameRate({ moving: true }), 30);
  assert.ok(frameRate({ moving: false }) < 30);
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
  assert.ok(fly.armSwing > rest.armSwing);
});

test('blinks briefly', () => {
  assert.ok(pose(50).eyeOpen < 1);
  assert.equal(pose(1000).eyeOpen, 1);
});
