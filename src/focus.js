'use strict';
// A focus timer, as pure functions: work, then a break, then work again.

const CHOICES = [
  { id: '25-5', label: '25 minutes work, 5 break', workMin: 25, breakMin: 5 },
  { id: '50-10', label: '50 minutes work, 10 break', workMin: 50, breakMin: 10 },
  { id: '15-3', label: '15 minutes work, 3 break', workMin: 15, breakMin: 3 },
];

const MESSAGES = {
  start: (m) => `Focus time! ${m} minutes. You can do it.`,
  break: (m) => `Break time! Stand up and stretch for ${m} minutes.`,
  work: (m) => `Back to it! Another ${m} minutes of focus.`,
};

function find(id) {
  return CHOICES.find((c) => c.id === id) || null;
}

/** Begin working at `now`. */
function start(id, now) {
  const choice = find(id);
  if (!choice) return null;
  return { id, phase: 'work', phaseEnds: now + choice.workMin * 60000 };
}

/** Move to the next phase when the time is up. Returns { timer, event: 'break' | 'work' | null }. */
function tick(timer, now) {
  if (!timer || now < timer.phaseEnds) return { timer, event: null };
  const choice = find(timer.id);
  if (timer.phase === 'work') {
    return { timer: { ...timer, phase: 'break', phaseEnds: now + choice.breakMin * 60000 }, event: 'break' };
  }
  return { timer: { ...timer, phase: 'work', phaseEnds: now + choice.workMin * 60000 }, event: 'work' };
}

/** Whole minutes left in the current phase, at least 1 while it runs. */
function minutesLeft(timer, now) {
  return Math.max(1, Math.ceil((timer.phaseEnds - now) / 60000));
}

module.exports = { CHOICES, MESSAGES, find, start, tick, minutesLeft };
