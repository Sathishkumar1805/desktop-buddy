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
  bolt: {
    // A salute with the wrench, tapped twice.
    wave(pose, p, k) {
      oneArmWave(pose, k, Math.max(0, swing(p, 2)) * 0.3, 2.35);
    },
    // The thruster sputters and lifts Bolt off the ground.
    quirk(pose, p, k) {
      pose.bob += (0.24 + swing(p, 9) * 0.05) * k;
      pose.legSwing = mix(pose.legSwing, 0.25 + swing(p, 4) * 0.2, k);
      pose.armL = mix(pose.armL, 0.8, k);
      pose.armR = mix(pose.armR, 0.8, k);
    },
  },
  nova: {
    // A two-finger salute that flicks outward.
    wave(pose, p, k) {
      oneArmWave(pose, k, p > 0.6 ? -0.5 : 0, 2.6);
      pose.headTilt = mix(pose.headTilt, 0.08, k);
    },
    // Juggles a small star (see nova.mjs).
    quirk(pose, p, k) {
      pose.armL = mix(pose.armL, 1.15 + swing(p, 3) * 0.3, k);
      pose.armR = mix(pose.armR, 1.15 - swing(p, 3) * 0.3, k);
      pose.headTurn = -swing(p, 1.5) * 0.3 * k;
    },
  },
  bramble: {
    // Reaches across and knocks on the door shield.
    wave(pose, p, k) {
      pose.armR = mix(pose.armR, -0.75 + Math.max(0, swing(p, 4)) * 0.35, k);
      pose.armForward = 1.4 * k;
      pose.headTurn = -0.3 * k;
    },
    // Ducks behind the door and peeks out (see bramble.mjs).
    quirk(pose, p, k) {
      pose.bob -= 0.08 * k;
      pose.headTilt = mix(pose.headTilt, -0.28, k);
    },
  },
  zip: {
    // The tail does the waving (see zip.mjs); a small hand joins in.
    wave(pose, p, k) {
      pose.armL = mix(pose.armL, 1.3 + swing(p, 3) * 0.2, k);
      pose.lean += -0.1 * k;
    },
    // Sticks to an invisible wall and tilts sideways.
    quirk(pose, p, k) {
      pose.lean = mix(pose.lean, 0.27, k);
      pose.bob += 0.25 * k;
      pose.armL = mix(pose.armL, 1.9, k);
      pose.armR = mix(pose.armR, 1.4, k);
      pose.headTilt = mix(pose.headTilt, -0.2, k);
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

// Each hero's own dance: small changes on top of the shared dance in pose.mjs.
// `t` is time in ms, `k` fades the dance in and out.
const beatOf = (t) => (t / 536) * Math.PI;

export const DANCES = {
  // A big twirl and a flourish of the cape.
  comet(p, k) {
    const b = beatOf(p.t);
    p.yaw += Math.sin(b / 2) * 0.9 * k;
    p.capeLift = mix(p.capeLift, 0.95, k);
    p.capeAmp = mix(p.capeAmp, 0.2, k);
  },
  // Arms up, swaying like branches in the wind.
  fern(p, k) {
    const sway = Math.sin(beatOf(p.t) / 2);
    p.armL = mix(p.armL, 2.3 + sway * 0.4, k);
    p.armR = mix(p.armR, 2.3 - sway * 0.4, k);
    p.lean += sway * 0.12 * k;
  },
  // Stepped, robot moves: everything snaps to notches.
  pixel(p, k) {
    const notch = Math.round(Math.sin(beatOf(p.t)) * 2) / 2;
    p.armL = mix(p.armL, 1.6 + notch * 0.9, k);
    p.armR = mix(p.armR, 1.6 - notch * 0.9, k);
    p.headTurn = mix(p.headTurn, Math.round(Math.sin(beatOf(p.t) / 2) * 3) / 3 * 0.6, k);
    p.lean = mix(p.lean, notch * 0.12, k);
  },
  // Slow and floaty, as if under water.
  tide(p, k) {
    const slow = Math.sin(beatOf(p.t) / 2);
    p.bob += (0.14 + slow * 0.08) * k;
    p.armL = mix(p.armL, 1.0 + slow * 0.7, k);
    p.armR = mix(p.armR, 1.0 - slow * 0.7, k);
    p.lean += slow * 0.1 * k;
  },
  // Quick little hops.
  ember(p, k) {
    p.bob += Math.abs(Math.sin(beatOf(p.t) * 2)) * 0.12 * k;
    p.headTilt += Math.sin(beatOf(p.t)) * 0.12 * k;
  },
  // The thruster lifts Bolt off the ground.
  bolt(p, k) {
    p.bob += (0.22 + Math.abs(Math.sin(beatOf(p.t) / 2)) * 0.2) * k;
    p.legSwing = mix(p.legSwing, 0.3 + Math.sin(beatOf(p.t) * 2) * 0.15, k);
  },
  // One hand tosses a star while the other points up.
  nova(p, k) {
    const toss = Math.sin(beatOf(p.t));
    p.armL = mix(p.armL, 2.6, k);
    p.armR = mix(p.armR, 1.3 + toss * 0.5, k);
    p.headTurn = mix(p.headTurn, -toss * 0.3, k);
  },
  // Bashes the shield in time with the beat.
  bramble(p, k) {
    p.armR = mix(p.armR, -0.75 + Math.abs(Math.sin(beatOf(p.t))) * 0.6, k);
    p.armForward = mix(p.armForward, 1.2, k);
    p.lean += Math.sin(beatOf(p.t)) * 0.1 * k;
  },
  // Sticks to an invisible wall and shimmies.
  zip(p, k) {
    p.lean = mix(p.lean, 0.25 + Math.sin(beatOf(p.t)) * 0.1, k);
    p.armL = mix(p.armL, 1.9, k);
    p.headTilt += -0.2 * k;
  },
};

/** Return `pose` with the hero's own dance moves added. */
export function applyDance(pose, heroId, k) {
  if (k <= 0 || !DANCES[heroId]) return pose;
  const next = { ...pose };
  DANCES[heroId](next, k);
  return next;
}
