// Pure animation logic shared by every hero: time and motion in, joint values out.

export const WAVE_MS = 2200;
export const QUIRK_MS = 2600;
export const QUIRK_EVERY_MS = 9000;

/** Frames per second to render at. Lower when nothing much is happening. */
export function frameRate({ moving, gesture = null }) {
  return moving || gesture ? 30 : 15;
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
    gesture: null,
  };
}
