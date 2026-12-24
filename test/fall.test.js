'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startFall, fallStep, MIN_DROP } = require('../src/fall');

const run = (fall, dt = 16, limit = 2000) => {
  const ys = [];
  let f = fall;
  for (let i = 0; i < limit && !f.landed; i++) { f = fallStep(f, dt); ys.push(f.y); }
  return { f, ys };
};

test('letting go near the ground is not a fall', () => {
  assert.equal(startFall(1000 - MIN_DROP + 1, 1000), null);
  assert.equal(startFall(1000, 1000), null);
  assert.ok(startFall(500, 1000));
});

test('it speeds up while falling and never goes below the ground', () => {
  const { f, ys } = run(startFall(0, 900));
  const gaps = ys.slice(1, 8).map((y, i) => y - ys[i]);
  assert.ok(gaps.every((g, i) => i === 0 || g >= gaps[i - 1]), 'accelerating');
  assert.ok(ys.every((y) => y <= 900), 'never through the floor');
  assert.equal(f.y, 900);
  assert.equal(f.landed, true);
});

test('a high drop bounces and settles; a low one just stops', () => {
  let bounced = 0;
  let f = startFall(0, 900);
  for (let i = 0; i < 3000 && !f.landed; i++) { f = fallStep(f, 16); if (f.impact && !f.landed) bounced += 1; }
  assert.ok(bounced >= 1 && bounced <= 2, `bounced ${bounced}`);
  assert.equal(run(startFall(880, 900)).f.bounces, 0);
});

test('a long pause does not tunnel through the floor', () => {
  const f = fallStep(startFall(0, 900), 5000);
  assert.ok(f.y <= 900);
});

test('a landed fall stays landed', () => {
  const { f } = run(startFall(0, 300));
  assert.equal(fallStep(f, 16).y, 300);
});
