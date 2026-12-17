// Each hero's own wave and idle quirk, as pure adjustments to a pose.
// `p` runs 0..1 through the gesture, `k` fades it in and out.
import { envelope } from './pose.mjs';

const mix = (from, to, k) => from + (to - from) * k;
const swing = (p, times) => Math.sin(p * Math.PI * 2 * times);

/** Raise the viewer's-right arm and swing it. */
function oneArmWave(pose, k, sway, height = 2.45) {
  pose.armR = mix(pose.armR, height + sway, k);
  pose.armForward = 0.35 * k;
}

export const MOVES = {
  comet: {
    wave(pose, p, k) {
      oneArmWave(pose, k, swing(p, 4) * 0.35);
      pose.headTilt = mix(pose.headTilt, -0.1, k);
    },
    // A quick hover, with a flick of the cape.
    quirk(pose, p, k) {
      pose.bob += Math.sin(p * Math.PI) * 0.22;
      pose.capeLift = mix(pose.capeLift, 0.6, k);
      pose.capeAmp = mix(pose.capeAmp, 0.12, k);
      pose.armL = mix(pose.armL, 0.7, k);
      pose.armR = mix(pose.armR, 0.7, k);
    },
  },
  fern: {
    // Both hands up, swaying like branches.
    wave(pose, p, k) {
      pose.armL = mix(pose.armL, 2.3 - swing(p, 2) * 0.3, k);
      pose.armR = mix(pose.armR, 2.3 + swing(p, 2) * 0.3, k);
      pose.armForward = 0.3 * k;
      pose.lean += swing(p, 2) * 0.1 * k;
    },
    // Looks up to check on the sprout while it grows.
    quirk(pose, p, k) {
      pose.headTurn = swing(p, 1) * 0.25 * k;
      pose.headTilt = mix(pose.headTilt, 0.16, k);
    },
  },
  pixel: {
    // A stepped, mechanical wave.
    wave(pose, p, k) {
      oneArmWave(pose, k, (Math.round(swing(p, 3) * 2) / 2) * 0.45);
    },
    // Head scans left and right in notches.
    quirk(pose, p, k) {
      pose.headTurn = (Math.round(swing(p, 1) * 3) / 3) * 0.6 * k;
    },
  },
  tide: {
    // A slow, wide wave, as if under water.
    wave(pose, p, k) {
      oneArmWave(pose, k, swing(p, 1.5) * 0.55, 2.2);
      pose.lean += swing(p, 1) * 0.08 * k;
    },
    // Floats and sways while bubbles rise.
    quirk(pose, p, k) {
      pose.bob += 0.12 * k;
      pose.lean += swing(p, 1.5) * 0.09 * k;
      pose.armL = mix(pose.armL, 0.8 + swing(p, 2) * 0.2, k);
      pose.armR = mix(pose.armR, 0.8 - swing(p, 2) * 0.2, k);
    },
  },
  ember: {
    // A quick little paw wave.
    wave(pose, p, k) {
      oneArmWave(pose, k, swing(p, 7) * 0.22, 2.3);
      pose.headTilt = mix(pose.headTilt, 0.18, k);
    },
    // Cocks the head and twitches the ears (see ember.mjs).
    quirk(pose, p, k) {
      pose.headTilt = mix(pose.headTilt, -0.22, k);
    },
  },
};

/** Return `pose` with the hero's gesture applied. */
export function applyGesture(pose, heroId, gesture) {
  if (!gesture) return pose;
  const next = { ...pose, gesture };
  MOVES[heroId][gesture.name](next, gesture.p, envelope(gesture.p));
  return next;
}
