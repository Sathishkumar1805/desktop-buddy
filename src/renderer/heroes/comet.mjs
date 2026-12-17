// Comet: masked flyer, purple and gold, orange cape. Feet rest at y = 0.
import { THREE, ball, capsule, group, mesh, patch } from '../parts.mjs';

const PURPLE = '#6f36bd';
const DEEP = '#4c2288';
const GOLD = '#f7c531';
const ORANGE = '#ff7a1a';
const SKIN = '#ffd1ae';
const INK = '#241338';
const HEAD = 0.62;

/** A point just outside the head, `yaw` across and `pitch` up from straight ahead. */
function onHead(yaw, pitch, out = 0) {
  const r = HEAD + out;
  return [r * Math.cos(pitch) * Math.sin(yaw), r * Math.sin(pitch), r * Math.cos(pitch) * Math.cos(yaw)];
}

function eye(side) {
  const g = group(onHead(side * 0.34, 0.02, 0.03),
    ball('#ffffff', 0.135, { scale: [0.95, 1.05, 0.45] }),
    ball(INK, 0.07, { at: [-side * 0.012, -0.008, 0.05], scale: [1, 1.1, 0.55] }),
    ball('#ffffff', 0.022, { at: [0.015, 0.028, 0.092] }));
  g.rotation.y = side * 0.34;
  return g;
}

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

function mouth() {
  const points = Array.from({ length: 9 }, (_, i) => {
    const u = i / 4 - 1;
    return new THREE.Vector3(...onHead(u * 0.19, -0.5 + u * u * 0.08, 0.008));
  });
  const curve = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(curve, 24, 0.022, 8), '#8a3b2a');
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
  const g = group([0, 1.62, 0],
    ball(SKIN, HEAD),
    patch(GOLD, HEAD * 1.025, Math.PI * 2, 0, 0.82, { rotate: [-0.12, 0, 0] }),
    mask(),
    ...eyes,
    tuft(),
    ball(SKIN, 0.045, { at: onHead(0, -0.24, -0.005) }),
    mouth(),
    ...[-1, 1].map((s) => ball('#ff9d8a', 0.07, { at: onHead(s * 0.6, -0.34, -0.012),
      scale: [1, 0.65, 0.3], rotate: [0.34, s * 0.6, 0] })));
  return { g, eyes };
}

function arm(side) {
  return group([side * 0.36, 0.98, 0],
    capsule(PURPLE, 0.11, 0.3, { at: [0, -0.22, 0] }),
    ball(GOLD, 0.135, { at: [0, -0.5, 0] }));
}

function leg(side) {
  return group([side * 0.17, 0.5, 0],
    capsule(DEEP, 0.12, 0.16, { at: [0, -0.18, 0] }),
    ball(GOLD, 0.16, { at: [0, -0.4, 0.05], scale: [1, 0.75, 1.3] }));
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
  const { g: headGroup, eyes } = head();
  const armL = arm(-1);
  const armR = arm(1);
  const legL = leg(-1);
  const legR = leg(1);
  const cloth = cape();
  const body = group(null,
    cloth.m,
    ball(PURPLE, 0.43, { at: [0, 0.76, 0], scale: [1, 1.08, 0.88] }),
    mesh(new THREE.TorusGeometry(0.375, 0.052, 10, 40), GOLD, {
      at: [0, 0.57, 0], rotate: [Math.PI / 2, 0, 0], scale: [1.02, 0.9, 1] }),
    emblem(),
    ...[-1, 1].map((s) => ball(GOLD, 0.085, { at: [s * 0.29, 1.1, 0.2] })),
    headGroup, armL, armR, legL, legR);
  const root = group(null, body);
  return { root, body, head: headGroup, eyes, armL, armR, legL, legR, update: cloth.update };
}
