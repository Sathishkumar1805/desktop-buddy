// Bolt: a tinkerer in a chunky copper work suit with a backpack thruster.
import { THREE, ball, capsule, group, mesh, patch } from '../parts.mjs';
import { HEAD, HEAD_Y, SKIN, arm, assemble, belt, cheeks, eye, leg, mouth, nose, onHead, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const COPPER = '#c9773b';
const SLATE = '#4a5566';
const STEEL = '#aeb9c6';
const CANVAS = '#d9b98a';
const HAIR = '#7a3b1d';
const LENS = '#8fe3ff';

const cylinder = (color, r, h, options) => mesh(new THREE.CylinderGeometry(r, r, h, 24), color, options);

function goggles() {
  return [-1, 1].map((s) => {
    const g = group(onHead(s * 0.27, 0.58, 0.05),
      mesh(new THREE.TorusGeometry(0.13, 0.04, 12, 28), SLATE),
      ball(LENS, 0.12, { scale: [1, 1, 0.3] }));
    g.rotation.set(-0.55, s * 0.3, 0);
    return g;
  });
}

function wrench() {
  return group([0.02, -0.66, 0.04],
    capsule(STEEL, 0.045, 0.3),
    mesh(new THREE.TorusGeometry(0.1, 0.042, 10, 24, Math.PI * 1.5), STEEL, {
      at: [0, -0.26, 0], rotate: [0, 0, -Math.PI * 0.25] }));
}

export function createBolt() {
  const eyes = [eye(-1), eye(1)];
  const head = group([0, HEAD_Y, 0],
    ball(SKIN, HEAD),
    patch(CANVAS, HEAD * 1.035, Math.PI * 2, 0, 0.95, { rotate: [-0.15, 0, 0] }),
    ...[-0.35, 0, 0.35].map((yaw) => ball(HAIR, 0.11, { at: onHead(yaw, 0.5, -0.05), scale: [1.4, 0.8, 0.8] })),
    ...goggles(),
    ...eyes,
    nose(),
    mouth(),
    ...cheeks());
  const armR = arm(1, SLATE, CANVAS);
  armR.add(wrench());
  const flames = [-1, 1].map((s) => mesh(new THREE.ConeGeometry(0.14, 0.5, 16), '#ffb02e', {
    at: [s * 0.5, 0.26, -0.3], rotate: [Math.PI, 0, 0], extra: { emissive: '#ff7a1a', emissiveIntensity: 0.9 } }));
  for (const flame of flames) flame.visible = false;
  return assemble({
    head,
    eyes,
    armL: arm(-1, SLATE, CANVAS),
    armR,
    legL: leg(-1, SLATE, COPPER),
    legR: leg(1, SLATE, COPPER),
    back: [...[-1, 1].map((s) => cylinder(COPPER, 0.16, 0.62, { at: [s * 0.46, 0.83, -0.32] })),
      ...[-1, 1].map((s) => ball(STEEL, 0.16, { at: [s * 0.46, 1.14, -0.32] })), ...flames],
    front: [torso(COPPER), belt(SLATE),
      // bib pocket, hex nut badge and shoulder rivets
      patch(SLATE, 0.442, 1.2, 0.9, 1.55, { at: [0, 0.76, 0], scale: [1, 1.08, 0.9] }),
      mesh(new THREE.TorusGeometry(0.075, 0.032, 8, 6), STEEL, { at: [0, 0.87, 0.42] }),
      ...[-1, 1].map((s) => ball(STEEL, 0.11, { at: [s * 0.31, 1.07, 0.12], scale: [1.2, 0.8, 1.2] }))],
    update(p) {
      const on = p.gesture?.name === 'quirk';
      flames.forEach((flame, i) => {
        flame.visible = on;
        if (on) flame.scale.setScalar(envelope(p.gesture.p) * (0.8 + Math.sin(p.t / 45 + i * 2) * 0.35));
      });
    },
  });
}
