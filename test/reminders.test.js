'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { MESSAGES, AWAY_AFTER_S, createSchedule, setMinutes, check } = require('../src/reminders');

const MIN = 60000;
const here = { idleS: 0, blocked: false };

test('nothing is due before the interval, then stretch and water take turns', () => {
  let s = createSchedule(0, 30);
  assert.equal(check(s, { ...here, now: 30 * MIN - 1 }).due, null);
  const seen = [];
  for (let i = 1; i <= 4; i++) {
    const r = check(s, { ...here, now: i * 30 * MIN });
    s = r.schedule;
    seen.push(r.due);
  }
  assert.deepEqual(seen, ['stretch', 'water', 'stretch', 'water']);
  assert.ok(seen.every((kind) => MESSAGES[kind]));
});

test('zero minutes turns reminders off', () => {
  const s = setMinutes(createSchedule(0, 30), 0, 0);
  assert.equal(check(s, { ...here, now: 999 * MIN }).due, null);
});

test('changing the interval starts counting again', () => {
  const s = setMinutes(createSchedule(0, 30), 20 * MIN, 15);
  assert.equal(check(s, { ...here, now: 34 * MIN }).due, null);
  assert.equal(check(s, { ...here, now: 35 * MIN }).due, 'stretch');
});

test('time away counts as a break', () => {
  const away = check(createSchedule(0, 30), { now: 40 * MIN, idleS: AWAY_AFTER_S, blocked: false });
  assert.equal(away.due, null);
  assert.equal(away.schedule.dueAt, 70 * MIN);
});

test('a reminder that cannot be shown waits', () => {
  const s = createSchedule(0, 30);
  const held = check(s, { now: 31 * MIN, idleS: 0, blocked: true });
  assert.equal(held.due, null);
  assert.equal(check(held.schedule, { ...here, now: 32 * MIN }).due, 'stretch');
});
