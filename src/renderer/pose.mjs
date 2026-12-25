// Pure animation logic shared by every hero: time and motion in, joint values out.

export const WAVE_MS = 2200;
export const QUIRK_MS = 2600;
export const QUIRK_EVERY_MS = 9000;

export const SQUASH_MS = 360;
export const FLIP_MS = 1100;

/** Frames per second to render at. Lower when nothing much is happening. */
export function frameRate({ state, gesture = null }) {
  if (state === 'sleep') return 5;
  return ['follow', 'land', 'drag'].includes(state) || gesture ? 30 : 15;
}

/** Height scale just after touchdown: dips, then springs back to 1. */
export function squash(sinceMs) {
  if (sinceMs < 0 || sinceMs >= SQUASH_MS) return 1;
  return 1 - Math.sin((sinceMs / SQUASH_MS) * Math.PI) * 0.16;
}

/** Turn a resting pose into listening: head tipped, one hand cupped by the ear. */
export function listen(p, k) {
  const mix = (from, to) => from + (to - from) * k;
  return {
    ...p,
    headTilt: p.headTilt + 0.16 * k,
    armL: mix(p.armL, 2.3 + Math.sin(p.t / 500) * 0.05),
    armForward: Math.max(p.armForward, 0.45 * k),
  };
}

/**
 * A backflip. `k` runs from 0 to 1 over FLIP_MS; outside that range the pose is unchanged.
 * Crouch, jump, one full turn backwards with arms and legs tucked, land with a squash.
 * The buddy shrinks a little in the air because its window is only just taller than it is.
 */
export function backflip(p, k) {
  if (!(k > 0 && k < 1)) return p;
  const CROUCH = 0.16;
  const LAND = 0.84;
  const air = Math.min(1, Math.max(0, (k - CROUCH) / (LAND - CROUCH))); // 0..1 while off the ground
  const turn = air * air * (3 - 2 * air); // slow start, slow end
  const arc = Math.sin(air * Math.PI);
  const tuck = Math.sin(air * Math.PI) ** 0.5; // arms and legs pull in for most of the turn
  const crouch = k < CROUCH ? Math.sin((k / CROUCH) * Math.PI / 2) : 0;
  const land = k > LAND ? Math.sin(((k - LAND) / (1 - LAND)) * Math.PI) : 0;
  const scale = 1 - 0.3 * arc;
  const angle = turn * Math.PI * 2;
  const centre = 1.05; // height of the middle of the body, in its own units
  return {
    ...p,
    flip: angle,
    // Turn around the middle of the body, not the feet.
    bob: p.bob + 0.45 * arc + centre * (1 - Math.cos(angle)),
    flipZ: centre * Math.sin(angle),
    flipScale: scale,
    armL: p.armL + (2.4 - p.armL) * tuck,
    armR: p.armR + (2.4 - p.armR) * tuck,
    armForward: Math.max(p.armForward, 0.9 * tuck),
    legSwing: p.legSwing + (1.1 - p.legSwing) * tuck,
    squash: 1 - 0.18 * crouch - 0.2 * land,
  };
}

/** Turn a resting pose into dancing, to a beat of about 112 per minute. `k` fades it in and out. */
export function dance(p, k) {
  if (k <= 0) return p;
  const mix = (from, to) => from + (to - from) * k;
  const beat = (p.t / 536) * Math.PI; // one step every 536 ms
  const step = Math.sin(beat);
  return {
    ...p,
    bob: p.bob + Math.abs(step) * 0.2 * k,
    lean: p.lean + step * 0.16 * k,
    yaw: mix(p.yaw, Math.sin(beat / 2) * 0.6),
    headTilt: p.headTilt + step * 0.16 * k,
    headTurn: mix(p.headTurn, Math.sin(beat / 2) * 0.3),
    armL: mix(p.armL, 1.7 + step * 0.8),
    armR: mix(p.armR, 1.7 - step * 0.8),
    armForward: Math.max(p.armForward, 0.2 * k),
    legSwing: mix(p.legSwing, step * 0.5),
    capeLift: mix(p.capeLift, 0.5),
    capeAmp: mix(p.capeAmp, 0.12),
  };
}

/** Turn a resting pose into hanging from the cursor. `k` fades from 0 to 1. */
export function dangle(p, k) {
  const mix = (from, to) => from + (to - from) * k;
  const kick = Math.sin((p.t / 700) * Math.PI * 2);
  return {
    ...p,
    armL: mix(p.armL, 1.5 + kick * 0.12),
    armR: mix(p.armR, 1.5 - kick * 0.12),
    lean: p.lean + kick * 0.07 * k,
    legSwing: mix(p.legSwing, kick * 0.45),
    capeLift: mix(p.capeLift, 0.02),
  };
}

/** Turn a resting pose into a sleeping one. `k` fades from awake (0) to asleep (1). */
export function doze(p, k) {
  const mix = (from, to) => from + (to - from) * k;
  const breath = Math.sin((p.t / 4200) * Math.PI * 2);
  return {
    ...p,
    bob: mix(p.bob, -0.05 + breath * 0.035),
    yaw: mix(p.yaw, p.yaw * 0.4),
    headTilt: mix(p.headTilt, 0.26 + breath * 0.03),
    armL: mix(p.armL, 0.1),
    armR: mix(p.armR, 0.1),
    capeAmp: mix(p.capeAmp, 0.015),
    eyeOpen: k > 0.5 ? 0.12 : p.eyeOpen,
  };
}

/** Move `current` toward `target`, independent of frame rate. */
export function ease(current, target, dtMs, tauMs = 140) {
  return current + (target - current) * (1 - Math.exp(-Math.max(0, dtMs) / tauMs));
}

/**
 * Which gesture is playing. A wave starts at `waveAt`; after it, the hero's
 * idle quirk plays at the end of every quiet stretch.
 * Returns null or { name: 'wave' | 'quirk', p: 0..1 }.
 */
export function gestureAt(now, waveAt) {
  const since = now - waveAt;
  if (since < 0) return null;
  if (since < WAVE_MS) return { name: 'wave', p: since / WAVE_MS };
  const phase = (since - WAVE_MS) % QUIRK_EVERY_MS;
  const start = QUIRK_EVERY_MS - QUIRK_MS;
  return phase >= start ? { name: 'quirk', p: (phase - start) / QUIRK_MS } : null;
}

/** 0 at both ends of a gesture, 1 through the middle. */
export function envelope(p) {
  return Math.max(0, Math.min(1, p * 5, (1 - p) * 5));
}

/**
 * `t` is time in ms. `travel` runs from 0 (resting) to 1 (flying).
 * `facing` runs from -1 (cursor on the left) to 1 (right).
 * Arm values are how far each arm is raised from hanging, in radians.
 */
export function pose(t, { travel = 0, facing = 1 } = {}) {
  const wave = (period) => Math.sin((t / period) * Math.PI * 2);
  const mix = (rest, fly) => rest + (fly - rest) * travel;
  const blink = t % 3800 < 140;
  const arm = mix(0.18 + wave(2600) * 0.04, 0.75 + wave(900) * 0.08);
  return {
    t,
    bob: mix(wave(2600) * 0.05, wave(900) * 0.07),
    lean: -facing * travel * 0.22,
    yaw: facing * mix(0.3, 0.55),
    headTilt: mix(wave(5200) * 0.05, 0),
    headTurn: 0,
    armL: arm,
    armR: arm,
    armForward: 0,
    legSwing: mix(0, 0.35),
    capeLift: mix(0.1, 0.75),
    // Phase advances at one rate so the cape never jumps when travel changes.
    capePhase: t / 180,
    capeAmp: mix(0.05, 0.13),
    eyeOpen: blink ? 0.12 : 1,
    squash: 1,
    flip: 0,
    flipZ: 0,
    flipScale: 1,
    gesture: null,
  };
}
