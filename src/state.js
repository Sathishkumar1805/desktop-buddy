'use strict';
// The buddy's states, as pure functions: idle, follow, land, wave, sleep.

const WAVE_MS = 2200;
const LAND_AFTER_MS = 4000; // cursor resting this long: come down to the ground
const SLEEP_AFTER_MS = 5 * 60 * 1000; // no cursor movement this long: doze off

/** A new buddy says hello. `waveAt` is when the latest wave began. */
function initialState(now) {
  return { name: 'wave', waveAt: now };
}

function requestWave(state, now) {
  return { name: 'wave', waveAt: now };
}

/**
 * `follow`: follow mode is on. `stillMs`: time since the cursor last moved.
 * `grounded`: the buddy is standing on its resting spot.
 */
function nextState(state, { now, follow, stillMs, grounded }) {
  const to = (name) => (name === state.name ? state : { ...state, name });
  if (stillMs >= SLEEP_AFTER_MS) return to(grounded ? 'sleep' : 'land');
  if (state.name === 'sleep') return requestWave(state, now); // woken up
  if (now - state.waveAt < WAVE_MS) return to('wave');
  if (follow && stillMs < LAND_AFTER_MS) return to('follow');
  return to(grounded ? 'idle' : 'land');
}

/** How long to wait before the next look at the cursor. */
function pollDelay(name, follow) {
  if (name === 'follow' || name === 'land') return 1000 / 30;
  if (follow) return name === 'sleep' ? 250 : 100;
  return name === 'sleep' ? 1000 : 500;
}

module.exports = {
  WAVE_MS, LAND_AFTER_MS, SLEEP_AFTER_MS, initialState, requestWave, nextState, pollDelay,
};
