'use strict';
// Time-aware messages, as pure functions: a morning hello, a late-night nudge,
// and a "take a real break" after a long stretch of work.

const LONG_WORK_MS = 2 * 60 * 60 * 1000;
const AWAY_S = 5 * 60; // no input for this long counts as a break, like the reminders

const MESSAGES = {
  morning: 'Good morning! Ready for a good day?',
  night: "It's getting late. Maybe wind down soon?",
  longwork: "You've been at it for 2 hours. How about a proper break?",
};

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** A night belongs to the evening it began on, so 1 a.m. and 11 p.m. count as one night. */
function nightKey(d) {
  const evening = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 5 ? 1 : 0));
  return dayKey(evening);
}

function createMoods(now) {
  return { workStart: now, nudgedAt: 0, greeted: '', nightNoted: '' };
}

/**
 * `idleS`: seconds since any input. `blocked`: a bubble cannot be shown now.
 * Returns { moods, due: 'morning' | 'night' | 'longwork' | null }.
 */
function check(moods, { now, idleS, blocked }) {
  if (idleS >= AWAY_S) return { moods: { ...moods, workStart: now }, due: null };
  if (blocked) return { moods, due: null };
  const d = new Date(now);
  const hour = d.getHours();
  if (hour >= 5 && hour < 11 && moods.greeted !== dayKey(d)) {
    return { moods: { ...moods, greeted: dayKey(d) }, due: 'morning' };
  }
  if ((hour >= 23 || hour < 4) && moods.nightNoted !== nightKey(d)) {
    return { moods: { ...moods, nightNoted: nightKey(d) }, due: 'night' };
  }
  if (now - moods.workStart >= LONG_WORK_MS && now - moods.nudgedAt >= LONG_WORK_MS) {
    return { moods: { ...moods, nudgedAt: now }, due: 'longwork' };
  }
  return { moods, due: null };
}

module.exports = { LONG_WORK_MS, MESSAGES, createMoods, check };
