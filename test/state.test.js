'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  WAVE_MS, LAND_AFTER_MS, SLEEP_AFTER_MS, initialState, requestWave, nextState, pollDelay,
} = require('../src/state');

const at = (over) => ({ now: 100000, follow: false, stillMs: 10000, grounded: true, ...over });
const rested = { name: 'idle', waveAt: 0 };

test('starts by waving, then settles to idle', () => {
  const start = initialState(100000);
  assert.equal(nextState(start, at({ now: 100000 + WAVE_MS - 1 })).name, 'wave');
  assert.equal(nextState(start, at({ now: 100000 + WAVE_MS })).name, 'idle');
});

test('follows a moving cursor only in follow mode', () => {
  assert.equal(nextState(rested, at({ follow: true, stillMs: 0 })).name, 'follow');
  assert.equal(nextState(rested, at({ follow: false, stillMs: 0 })).name, 'idle');
});

test('lands once the cursor rests, then idles', () => {
  const flying = { name: 'follow', waveAt: 0 };
  const rest = { follow: true, stillMs: LAND_AFTER_MS, grounded: false };
  assert.equal(nextState(flying, at(rest)).name, 'land');
  assert.equal(nextState(flying, at({ ...rest, grounded: true })).name, 'idle');
});

test('sleeps after five minutes without cursor movement', () => {
  assert.equal(SLEEP_AFTER_MS, 300000);
  assert.equal(nextState(rested, at({ stillMs: SLEEP_AFTER_MS - 1 })).name, 'idle');
  assert.equal(nextState(rested, at({ stillMs: SLEEP_AFTER_MS })).name, 'sleep');
});

test('lands before falling asleep', () => {
  assert.equal(nextState(rested, at({ stillMs: SLEEP_AFTER_MS, grounded: false })).name, 'land');
});

test('wakes with a wave', () => {
  const woken = nextState({ name: 'sleep', waveAt: 0 }, at({ stillMs: 0 }));
  assert.deepEqual(woken, { name: 'wave', waveAt: 100000 });
});

test('a requested wave restarts the clock', () => {
  assert.deepEqual(requestWave(rested, 5), { name: 'wave', waveAt: 5 });
});

test('looks at the cursor least often when asleep, most when it is near', () => {
  assert.ok(pollDelay('sleep', false) > pollDelay('idle', false));
  assert.ok(pollDelay('idle', false) > pollDelay('idle', false, true));
  assert.equal(pollDelay('drag', false), pollDelay('follow', true));
});

test('dragging overrides everything, then settles', () => {
  const held = nextState({ name: 'sleep', waveAt: 0 }, at({ dragging: true, stillMs: SLEEP_AFTER_MS }));
  assert.equal(held.name, 'drag');
  assert.equal(nextState(held, at({})).name, 'idle');
});
