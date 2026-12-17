// Zip: a gecko courier with goggles and a satchel.
import { THREE, ball, capsule, group, mesh } from '../parts.mjs';
import { HEAD, HEAD_Y, INK, arm, assemble, leg, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const LIME = '#8fd63f';
const DEEP = '#4f9a2c';
const BELLY = '#f4f0a8';
const LEATHER = '#8a5a33';
const ORANGE = '#ff9f2e';

/** Big eyes that sit up on top of the head. */
function geckoEye(side) {
  return group([side * 0.34, 0.34, 0.36],
    ball('#ffffff', 0.18, { at: [0, 0.01, 0.11], scale: [1, 1, 0.7] }),
    ball(INK, 0.09, { at: [0, 0.01, 0.23], scale: [0.75, 1.15, 0.5] }),
    ball('#ffffff', 0.03, { at: [0.03, 0.06, 0.28] }));
}

/** A toe pad hand or foot. */
function toes(limb, y, z) {
  limb.add(...[-1, 0, 1].map((i) => ball(ORANGE, 0.055, { at: [i * 0.1, y, z + (i ? 0 : 0.04)] })));
  return limb;
}

export function createZip() {
  const eyes = [geckoEye(-1), geckoEye(1)];
  const smile = new THREE.CatmullRomCurve3([-0.3, -0.15, 0, 0.15, 0.3].map((x) =>
    new THREE.Vector3(x, -0.24 + x * x * 0.9, Math.sqrt(0.4 - x * x * 1.2))));
  const head = group([0, HEAD_Y, 0],
    ball(LIME, HEAD, { scale: [1.1, 0.82, 1] }),
    ball(BELLY, 0.42, { at: [0, -0.22, 0.19], scale: [1.15, 0.62, 0.92] }),
    mesh(new THREE.TubeGeometry(smile, 24, 0.022, 8), DEEP),
    ...[-0.07, 0.07].map((x) => ball(DEEP, 0.022, { at: [x, -0.06, 0.62] })),
    ...[[-0.14, 0.46], [0.04, 0.5], [0.17, 0.44]].map(([x, y]) => ball(DEEP, 0.05, { at: [x, y, 0.2] })),
    // goggles pushed back over the eyes' strap
    mesh(new THREE.TorusGeometry(0.6, 0.04, 8, 48), LEATHER, {
      at: [0, 0.22, -0.04], rotate: [Math.PI / 2 - 0.25, 0, 0], scale: [1.08, 0.92, 1] }),
    // the bulbs stay put when the eyes blink
    ...[-1, 1].map((s) => ball(LIME, 0.24, { at: [s * 0.34, 0.34, 0.36] })),
    ...eyes,
    ...[-1, 1].map((s) => mesh(new THREE.TorusGeometry(0.19, 0.035, 10, 32), ORANGE, {
      at: [s * 0.34, 0.37, 0.56], rotate: [-0.12, 0, 0] })));

  const count = 30;
  const segments = Array.from({ length: count }, (_, i) =>
    ball(i % 7 < 2 ? DEEP : LIME, 0.17 * (1 - i / count) + 0.035));
  const tail = group([0.1, 0.55, -0.3], ...segments);

  function curl(lift, sway) {
    segments.forEach((segment, i) => {
      const u = i / (count - 1);
      const reach = Math.sin(u * Math.PI * 0.62) * (0.95 - lift * 0.3);
      segment.position.set(reach + Math.sin(u * 4) * sway * u,
        -0.3 * Math.sin(u * Math.PI) + u * u * (0.45 + lift * 0.65), -0.2 * u);
    });
  }
  curl(0, 0);

  const strap = mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 40), LEATHER, {
    at: [0, 0.8, 0], rotate: [Math.PI / 2, -0.7, 0], scale: [1.02, 0.95, 1] });
  return assemble({
    head,
    eyes,
    armL: toes(arm(-1, LIME, ORANGE), -0.6, 0.05),
    armR: toes(arm(1, LIME, ORANGE), -0.6, 0.05),
    legL: toes(leg(-1, DEEP, ORANGE), -0.43, 0.24),
    legR: toes(leg(1, DEEP, ORANGE), -0.43, 0.24),
    back: [tail],
    front: [torso(LIME),
      ball(BELLY, 0.3, { at: [0, 0.73, 0.17], scale: [0.95, 1.15, 0.75] }),
      strap,
      group([-0.4, 0.55, 0.22],
        ball(LEATHER, 0.2, { scale: [1, 0.85, 0.6] }),
        capsule('#6d4526', 0.035, 0.24, { at: [0, 0.08, 0.11], rotate: [0, 0, Math.PI / 2] }),
        ball(BELLY, 0.035, { at: [0, 0.01, 0.13] }))],
    update(p) {
      const wag = p.gesture?.name === 'wave' ? envelope(p.gesture.p) : 0;
      curl(wag, Math.sin(p.t / 800) * 0.05 + Math.sin(p.t / 110) * 0.28 * wag);
    },
  });
}
