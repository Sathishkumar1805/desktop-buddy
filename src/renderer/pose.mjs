// Pure animation logic shared by every hero: time and motion in, joint values out.

/** Frames per second to render at. Lower when the buddy is not travelling. */
export function frameRate({ moving }) {
  return moving ? 30 : 15;
}

/** Move `current` toward `target`, independent of frame rate. */
export function ease(current, target, dtMs, tauMs = 140) {
  return current + (target - current) * (1 - Math.exp(-Math.max(0, dtMs) / tauMs));
}

/**
 * `t` is time in ms. `travel` runs from 0 (resting) to 1 (flying).
 * `facing` runs from -1 (cursor on the left) to 1 (right).
 */
export function pose(t, { travel = 0, facing = 1 } = {}) {
  const wave = (period) => Math.sin((t / period) * Math.PI * 2);
  const mix = (rest, fly) => rest + (fly - rest) * travel;
  const blink = t % 3800 < 140;
  return {
    bob: mix(wave(2600) * 0.05, wave(900) * 0.07),
    lean: -facing * travel * 0.22,
    yaw: facing * mix(0.3, 0.55),
    headTilt: mix(wave(5200) * 0.05, 0),
    armSwing: mix(0.18 + wave(2600) * 0.04, 0.75 + wave(900) * 0.08),
    legSwing: mix(0, 0.35),
    capeLift: mix(0.1, 0.75),
    // Phase advances at one rate so the cape never jumps when travel changes.
    capePhase: t / 180,
    capeAmp: mix(0.05, 0.13),
    eyeOpen: blink ? 0.12 : 1,
  };
}
