'use strict';
// Pure reminder schedule: stretch and water take turns.

const MESSAGES = {
  stretch: 'Time to stretch! Stand up and roll your shoulders.',
  water: 'Water break! Have a few sips.',
};
const KINDS = Object.keys(MESSAGES);
const INTERVALS_MIN = [15, 30, 45, 60, 90]; // choices offered in the tray
const DEFAULT_MIN = 30;
const AWAY_AFTER_S = 5 * 60; // no keyboard or mouse for this long counts as a break

function createSchedule(now, minutes = DEFAULT_MIN) {
  return { minutes, next: 0, dueAt: now + minutes * 60000 };
}

/** Change the interval (0 turns reminders off). Counting starts again from `now`. */
function setMinutes(schedule, now, minutes) {
  return { ...schedule, minutes, dueAt: now + minutes * 60000 };
}

/**
 * `idleS`: seconds since any keyboard or mouse input. `blocked`: the bubble
 * cannot be shown right now. Returns { schedule, due: 'stretch' | 'water' | null }.
 */
function check(schedule, { now, idleS, blocked }) {
  if (!schedule.minutes) return { schedule, due: null };
  // Someone who is away is already taking a break: count from their return.
  if (idleS >= AWAY_AFTER_S) {
    return { schedule: { ...schedule, dueAt: now + schedule.minutes * 60000 }, due: null };
  }
  if (now < schedule.dueAt || blocked) return { schedule, due: null };
  return {
    schedule: {
      ...schedule,
      next: (schedule.next + 1) % KINDS.length,
      dueAt: now + schedule.minutes * 60000,
    },
    due: KINDS[schedule.next],
  };
}

module.exports = {
  MESSAGES, INTERVALS_MIN, DEFAULT_MIN, AWAY_AFTER_S,
  createSchedule, setMinutes, check,
};
