// Bramble: a gentle giant knight who carries a round wooden door as a shield.
import { THREE, ball, capsule, group, mesh, patch } from '../parts.mjs';
import { HEAD, HEAD_Y, SKIN, arm, assemble, belt, cheeks, eye, leg, mouth, nose, onHead, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const MOSS = '#6d8b3c';
const PEWTER = '#9aa3a8';
const WOOD = '#9c6634';
const PLANK = '#7d4f27';
const IRON = '#3f4448';
const BEARD = '#a5542a';
const BERRY = '#a3305a';

const HOME = [-0.62, 0.66, 0.42];

function door() {
  const disc = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 40), WOOD, { rotate: [Math.PI / 2, 0, 0] });
  return group(HOME, disc,
    ...[-0.2, 0, 0.2].map((x) =>
      capsule(PLANK, 0.012, 2 * Math.sqrt(0.42 ** 2 - x * x) - 0.05, { at: [x + 0.1, 0, 0.052] })),
    // two strap hinges and a doorknob
    ...[0.2, -0.2].map((y) => capsule(IRON, 0.032, 0.34, { at: [-0.17, y, 0.062], rotate: [0, 0, Math.PI / 2] })),
    ball(IRON, 0.065, { at: [0.26, -0.01, 0.09] }),
    mesh(new THREE.TorusGeometry(0.46, 0.035, 10, 48), PLANK));
}

export function createBramble() {
  const eyes = [eye(-1), eye(1)];
  const head = group([0, HEAD_Y, 0],
    ball(SKIN, HEAD),
    // open-faced helm with a leaf crest
    patch(PEWTER, HEAD * 1.06, Math.PI * 2, 0, 1.0, { rotate: [-0.14, 0, 0] }),
    ball(MOSS, 0.14, { at: [0, 0.72, -0.02], scale: [0.6, 1.3, 1.5] }),
    ball(BERRY, 0.07, { at: [0.1, 0.72, 0.14] }),
    ...[-1, 1].map((s) => ball(PEWTER, 0.16, { at: [s * 0.6, -0.02, 0], scale: [0.55, 1.4, 1] })),
    ...[-0.75, -0.42, 0, 0.42, 0.75].map((yaw) =>
      ball(BEARD, 0.17, { at: onHead(yaw, -0.72 + Math.abs(yaw) * 0.22, -0.07) })),
    ...eyes,
    nose('#f2b497'),
    mouth(),
    ...cheeks());
  const shield = door();
  return assemble({
    head,
    eyes,
    armL: arm(-1, MOSS, PEWTER),
    armR: arm(1, MOSS, PEWTER),
    legL: leg(-1, PLANK, PEWTER),
    legR: leg(1, PLANK, PEWTER),
    front: [group(null, ball(MOSS, 0.47, { at: [0, 0.76, 0], scale: [1.08, 1.05, 0.9] })),
      belt(IRON, 0.57, 0.43),
      ...[-1, 1].map((s) => ball(PEWTER, 0.17, { at: [s * 0.37, 1.05, 0.04], scale: [1.1, 0.75, 1.1] })),
      shield],
    update(p) {
      // Slide the door to the middle and duck behind it.
      const k = p.gesture?.name === 'quirk' ? envelope(p.gesture.p) : 0;
      // For the wave, bring it in far enough to knock on.
      const knock = p.gesture?.name === 'wave' ? envelope(p.gesture.p) : 0;
      shield.position.set(HOME[0] * (1 - k) + 0.3 * knock, HOME[1] + 0.22 * k,
        HOME[2] + 0.36 * k - 0.06 * knock);
      shield.scale.setScalar(1 + 0.45 * k);
    },
  });
}
