// Tide: a diver hero with a round helmet.
import { THREE, ball, capsule, group, mesh, patch } from '../parts.mjs';
import { HEAD, HEAD_Y, SKIN, arm, assemble, belt, cheeks, eye, leg, mouth, nose, onHead, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const SUIT = '#1f7fd1';
const NAVY = '#15487f';
const BRASS = '#e0a93b';
const CORAL = '#ff6f61';
const HAIR = '#3b2a20';

function helmet() {
  const r = HEAD * 1.2;
  const glass = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.MeshStandardMaterial({
    color: '#bfe9ff', transparent: true, opacity: 0.2, roughness: 0.08, depthWrite: false }));
  return [glass,
    mesh(new THREE.TorusGeometry(r * 0.62, 0.08, 12, 48), BRASS, {
      at: [0, -r * 0.79, 0], rotate: [Math.PI / 2, 0, 0] }),
    ball(BRASS, 0.09, { at: [0, r, 0], scale: [1.4, 0.6, 1.4] }),
    ...[-1, 1].map((s) => ball(BRASS, 0.15, { at: [s * r, 0, 0], scale: [0.45, 1, 1] })),
    // a glint on the glass
    ball('#ffffff', 0.09, { at: [-0.4, 0.42, 0.46], scale: [0.55, 1.5, 0.2], rotate: [0, -0.6, -0.6] })];
}

function flipper(side) {
  const g = leg(side, NAVY, CORAL);
  g.add(ball(CORAL, 0.17, { at: [side * 0.04, -0.45, 0.27], scale: [1, 0.3, 1.5] }));
  return g;
}

export function createTide() {
  const eyes = [eye(-1), eye(1)];
  const head = group([0, HEAD_Y, 0],
    ball(SKIN, HEAD),
    patch(HAIR, HEAD * 1.025, Math.PI * 2, 0, 0.9, { rotate: [-0.2, 0, 0] }),
    ball(HAIR, 0.19, { at: onHead(-0.3, 0.72, -0.05), scale: [1.4, 0.7, 0.8] }),
    ...eyes,
    nose(),
    mouth(),
    ...cheeks(),
    ...helmet());
  const bubbles = Array.from({ length: 4 }, () => ball('#9fdcff', 0.07, {
    extra: { transparent: true, opacity: 0.75, emissive: '#4fb8ee', emissiveIntensity: 0.4 } }));
  const rising = group(null, ...bubbles);
  rising.visible = false;
  return assemble({
    head,
    eyes,
    armL: arm(-1, SUIT, CORAL),
    armR: arm(1, SUIT, CORAL),
    legL: flipper(-1),
    legR: flipper(1),
    back: [...[-1, 1].map((s) => capsule(BRASS, 0.13, 0.4, { at: [s * 0.2, 0.9, -0.42] }))],
    front: [torso(SUIT), belt(NAVY),
      ball(BRASS, 0.1, { at: [0, 0.82, 0.38], scale: [1, 1, 0.45] }),
      ball('#e8f7ff', 0.06, { at: [0, 0.82, 0.42], scale: [1, 1, 0.4] }),
      rising],
    update(p) {
      rising.visible = p.gesture?.name === 'quirk';
      if (!rising.visible) return;
      bubbles.forEach((b, i) => {
        const rise = (p.gesture.p * 2 + i * 0.27) % 1;
        b.position.set(0.72 + Math.sin(rise * 9 + i) * 0.12, 1.3 + rise * 1.2, 0.2);
        b.scale.setScalar((0.5 + rise * 0.8) * envelope(p.gesture.p));
      });
    },
  });
}
