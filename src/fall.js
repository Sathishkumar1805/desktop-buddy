'use strict';
// Pure physics for letting go of the buddy in mid-air: it falls, hits the ground, bounces
// a little and settles. Units are pixels and milliseconds.

const GRAVITY = 0.0025; // px per ms squared: about 2.5 screens' worth of height per second
const BOUNCE = 0.3; // the share of speed kept after a bounce
const MIN_BOUNCE_SPEED = 0.35; // slower impacts just stop
const MAX_STEP_MS = 50; // a long pause must not make it tunnel through the floor
const MIN_DROP = 6; // letting go this close to the ground is not a fall

/** `y` is the top of the buddy; `groundY` is where that is when it stands on the ground. */
function startFall(y, groundY) {
  return y < groundY - MIN_DROP ? { y, vy: 0, groundY, bounces: 0, landed: false } : null;
}

/** Advance the fall by `dtMs`. `impact` is true on the frame it first touches the ground. */
function fallStep(fall, dtMs) {
  if (fall.landed) return { ...fall, impact: false };
  const dt = Math.min(Math.max(dtMs, 0), MAX_STEP_MS);
  const vy = fall.vy + GRAVITY * dt;
  const y = fall.y + vy * dt;
  if (y < fall.groundY) return { ...fall, y, vy, impact: false };
  if (vy >= MIN_BOUNCE_SPEED && fall.bounces < 2) {
    return { ...fall, y: fall.groundY, vy: -vy * BOUNCE, bounces: fall.bounces + 1, impact: true };
  }
  return { ...fall, y: fall.groundY, vy: 0, landed: true, impact: true };
}

module.exports = { GRAVITY, BOUNCE, MIN_DROP, startFall, fallStep };
