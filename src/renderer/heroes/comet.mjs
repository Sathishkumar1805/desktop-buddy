// Comet: masked flyer, purple and gold, orange cape. Feet rest at y = 0.
import { THREE, ball, group, mesh, patch } from '../parts.mjs';
import { HEAD, HEAD_Y, SKIN, arm, assemble, belt, cheeks, eye, leg, mouth, nose, onHead, torso } from './common.mjs';

const PURPLE = '#6f36bd';
const DEEP = '#4c2288';
const GOLD = '#f7c531';
const ORANGE = '#ff7a1a';
/** Domino mask: a band wrapped round the face with rounded ends. */
function mask() {
  const geometry = new THREE.PlaneGeometry(2, 2, 40, 8);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i);
    const v = position.getY(i);
    const half = 0.27 * Math.max(0, 1 - Math.abs(u) ** 6) ** 0.5 + 0.012;
    position.setXYZ(i, ...onHead(u * 1.12, 0.02 + v * half, 0.012));
  }
  geometry.computeVertexNormals();
  return mesh(geometry, DEEP, { extra: { side: THREE.DoubleSide } });
}

/** Forelock: shrinking balls along a curve, like a comet tail. */
function tuft() {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.12, 0.55, 0.3),
    new THREE.Vector3(0.02, 0.98, 0.34),
    new THREE.Vector3(0.42, 0.8, 0.18));
  const count = 48;
  return group(null, ...Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return ball(GOLD, 0.15 * (1 - t) + 0.025, { at: curve.getPoint(t).toArray() });
  }));
}

function head() {
  const eyes = [eye(-1), eye(1)];
  const g = group([0, HEAD_Y, 0],
    ball(SKIN, HEAD),
    patch(GOLD, HEAD * 1.025, Math.PI * 2, 0, 0.82, { rotate: [-0.12, 0, 0] }),
    mask(),
    ...eyes,
    tuft(),
    nose(),
    mouth(),
    ...cheeks());
  return { g, eyes };
}

/** Chest emblem: a little comet. */
function emblem() {
  return group([0, 0.86, 0.4],
    ball(GOLD, 0.09, { at: [0.04, -0.03, 0], scale: [1, 1, 0.45] }),
    mesh(new THREE.ConeGeometry(0.075, 0.2, 16), GOLD, {
      at: [-0.06, 0.05, -0.005], rotate: [0, 0, Math.PI * 0.28], scale: [1, 1, 0.35] }));
}

function cape() {
  const COLS = 12;
  const ROWS = 14;
  const geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS);
  const m = mesh(geometry, ORANGE, {
    extra: { side: THREE.DoubleSide, emissive: ORANGE, emissiveIntensity: 0.28 } });
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;

  function update(p) {
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i) - 0.5; // -0.5 .. 0.5 across
      const v = 1 - uv.getY(i); // 0 at the shoulders, 1 at the hem
      const ripple = Math.sin(p.capePhase - v * 4 + u * 3) * p.capeAmp * v;
      const x = u * (0.72 + Math.sin(v * Math.PI / 2) * 0.95);
      // u * u rounds off the hem.
      const y = 1.16 - v * (1.02 - p.capeLift * 0.5 - u * u * 0.7) + ripple * 0.6;
      const z = -0.3 - v * (0.2 + p.capeLift * 0.8) + u * u * 0.5 * v + ripple;
      position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  return { m, update };
}

export function createComet() {
  const { g, eyes } = head();
  const cloth = cape();
  return assemble({
    head: g,
    eyes,
    armL: arm(-1, PURPLE, GOLD),
    armR: arm(1, PURPLE, GOLD),
    legL: leg(-1, DEEP, GOLD),
    legR: leg(1, DEEP, GOLD),
    back: [cloth.m],
    front: [torso(PURPLE), belt(GOLD), emblem(),
      ...[-1, 1].map((side) => ball(GOLD, 0.085, { at: [side * 0.29, 1.1, 0.2] }))],
    update: cloth.update,
  });
}
