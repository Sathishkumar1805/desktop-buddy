'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const moods = require('../src/moods');
const focus = require('../src/focus');
const { parseCommand, describe, addNote, readList, MAX_LIST } = require('../src/commands');
const { looksFinished, shouldCelebrate } = require('../src/downloads');

const at = (h, m = 0, day = 22) => new Date(2026, 11, day, h, m).getTime();
const input = { idleS: 0, blocked: false };

test('says good morning once a day, on the first activity', () => {
  let m = moods.createMoods(at(7));
  let r = moods.check(m, { now: at(7, 5), ...input });
  assert.equal(r.due, 'morning');
  r = moods.check(r.moods, { now: at(7, 10), ...input });
  assert.equal(r.due, null);
  r = moods.check(r.moods, { now: at(8, 0, 23), ...input });
  assert.equal(r.due, 'morning', 'again the next day');
  assert.equal(moods.check(moods.createMoods(at(14)), { now: at(14), ...input }).due, null, 'not in the afternoon');
});

test('notes a late night once, even across midnight', () => {
  let r = moods.check(moods.createMoods(at(23, 10)), { now: at(23, 30), ...input });
  assert.equal(r.due, 'night');
  r = moods.check(r.moods, { now: at(1, 0, 23), ...input });
  assert.equal(r.due, null, 'same night');
  r = moods.check(r.moods, { now: at(23, 30, 23), ...input });
  assert.equal(r.due, 'night', 'the next night');
});

test('nudges after two hours of work, and a break resets it', () => {
  const start = at(13);
  let r = moods.check(moods.createMoods(start), { now: start + moods.LONG_WORK_MS - 1000, ...input });
  assert.equal(r.due, null);
  r = moods.check(r.moods, { now: start + moods.LONG_WORK_MS, ...input });
  assert.equal(r.due, 'longwork');
  r = moods.check(r.moods, { now: start + moods.LONG_WORK_MS + 60000, ...input });
  assert.equal(r.due, null, 'not again straight away');
  const away = moods.check(moods.createMoods(start), { now: start + 3 * 3600000, idleS: 600, blocked: false });
  assert.equal(away.due, null);
  assert.equal(away.moods.workStart, start + 3 * 3600000, 'time away restarts the count');
  assert.equal(moods.check(moods.createMoods(start), { now: start + 3 * 3600000, idleS: 0, blocked: true }).due, null);
});

test('the focus timer goes work, break, work', () => {
  const t0 = 1_000_000;
  let t = focus.start('25-5', t0);
  assert.equal(t.phase, 'work');
  assert.equal(focus.tick(t, t0 + 25 * 60000 - 1).event, null);
  let r = focus.tick(t, t0 + 25 * 60000);
  assert.equal(r.event, 'break');
  assert.equal(r.timer.phaseEnds, t0 + 30 * 60000);
  r = focus.tick(r.timer, t0 + 30 * 60000);
  assert.equal(r.event, 'work');
  assert.equal(focus.start('nope', t0), null);
  assert.equal(focus.minutesLeft(t, t0 + 25 * 60000 - 100), 1);
  assert.equal(focus.tick(null, t0).event, null);
});

test('timers and reminders are understood, in digits and in words', () => {
  assert.deepEqual(parseCommand('Set a timer for 5 minutes'), { type: 'timer', ms: 300000, label: '' });
  assert.deepEqual(parseCommand('timer 10 min'), { type: 'timer', ms: 600000, label: '' });
  assert.deepEqual(parseCommand('Remind me in ten minutes to call mum.'), { type: 'timer', ms: 600000, label: 'call mum' });
  assert.deepEqual(parseCommand('remind me to take the pizza out in 20 minutes'), { type: 'timer', ms: 1200000, label: 'take the pizza out' });
  assert.deepEqual(parseCommand('remind me in an hour'), { type: 'timer', ms: 3600000, label: '' });
  assert.deepEqual(parseCommand('remind me in 30 seconds'), { type: 'timer', ms: 30000, label: '' });
  assert.equal(parseCommand('set a timer for 100 hours'), null, 'too long');
  assert.equal(parseCommand('set a timer for 0 minutes'), null);
});

test('notes and lists are understood; ordinary chat is left alone', () => {
  assert.deepEqual(parseCommand('Add milk to my list'), { type: 'note', text: 'milk' });
  assert.deepEqual(parseCommand('add eggs and bread to the shopping list.'), { type: 'note', text: 'eggs and bread' });
  assert.deepEqual(parseCommand('remember to buy stamps'), { type: 'note', text: 'buy stamps' });
  assert.deepEqual(parseCommand("what's on my list"), { type: 'list' });
  assert.deepEqual(parseCommand('clear my list'), { type: 'clear' });
  for (const chat of ['hello there', 'remember when we talked about space?', 'what is a timer', 'tell me about my day', 'add 2 and 3']) {
    assert.equal(parseCommand(chat), null, chat);
  }
});

test('lists keep the newest notes, and read out nicely', () => {
  let list = [];
  for (let i = 0; i < MAX_LIST + 5; i++) list = addNote(list, `n${i}`);
  assert.equal(list.length, MAX_LIST);
  assert.equal(list.at(-1), `n${MAX_LIST + 4}`);
  assert.equal(readList([]), 'Your list is empty.');
  assert.equal(readList(['milk', 'eggs']), 'On your list: milk, eggs.');
  assert.equal(describe(30000), '30 seconds');
  assert.equal(describe(600000), '10 minutes');
  assert.equal(describe(5400000), '1 hour 30 minutes');
});

test('only finished-looking downloads whose size has settled are celebrated, once', () => {
  assert.ok(looksFinished('report.pdf'));
  for (const bad of ['a.crdownload', 'b.download', 'c.part', '.DS_Store', '', 5]) assert.ok(!looksFinished(bad), String(bad));
  const seen = new Set();
  assert.equal(shouldCelebrate(seen, 'a.zip', 100, 150), false, 'still growing');
  assert.equal(shouldCelebrate(seen, 'a.zip', 150, 150), true);
  seen.add('a.zip');
  assert.equal(shouldCelebrate(seen, 'a.zip', 150, 150), false, 'already announced');
  assert.equal(shouldCelebrate(seen, 'empty.txt', 0, 0), false);
});
