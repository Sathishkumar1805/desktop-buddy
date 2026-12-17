// Parts every hero shares, so they read as one family. Feet rest at y = 0.
import { THREE, ball, capsule, group, mesh } from '../parts.mjs';

export const INK = '#241338';
export const SKIN = '#ffd1ae';
export const HEAD = 0.62;
export const HEAD_Y = 1.62;

/** A point just outside the head, `yaw` across and `pitch` up from straight ahead. */
export function onHead(yaw, pitch, out = 0) {
  const r = HEAD + out;
  return [r * Math.cos(pitch) * Math.sin(yaw), r * Math.sin(pitch), r * Math.cos(pitch) * Math.cos(yaw)];
}

export function eye(side, at = onHead(side * 0.34, 0.02, 0.03)) {
  const g = group(at,
    ball('#ffffff', 0.135, { scale: [0.95, 1.05, 0.45] }),
    ball(INK, 0.07, { at: [-side * 0.012, -0.008, 0.05], scale: [1, 1.1, 0.55] }),
    ball('#ffffff', 0.022, { at: [0.015, 0.028, 0.092] }));
  g.rotation.y = side * 0.34;
  return g;
}

export function mouth() {
  const points = Array.from({ length: 9 }, (_, i) => {
    const u = i / 4 - 1;
    return new THREE.Vector3(...onHead(u * 0.19, -0.5 + u * u * 0.08, 0.008));
  });
  const curve = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(curve, 24, 0.022, 8), '#8a3b2a');
}

export const cheeks = (color = '#ff9d8a') => [-1, 1].map((s) =>
  ball(color, 0.07, { at: onHead(s * 0.6, -0.34, -0.012),
    scale: [1, 0.65, 0.3], rotate: [0.34, s * 0.6, 0] }));

export const nose = (color = SKIN) => ball(color, 0.045, { at: onHead(0, -0.24, -0.005) });

export function arm(side, sleeve, hand) {
  return group([side * 0.36, 0.98, 0],
    capsule(sleeve, 0.11, 0.3, { at: [0, -0.22, 0] }),
    ball(hand, 0.135, { at: [0, -0.5, 0] }));
}

export function leg(side, trouser, boot) {
  return group([side * 0.17, 0.5, 0],
    capsule(trouser, 0.12, 0.16, { at: [0, -0.18, 0] }),
    ball(boot, 0.16, { at: [0, -0.4, 0.05], scale: [1, 0.75, 1.3] }));
}

export const torso = (color) => ball(color, 0.43, { at: [0, 0.76, 0], scale: [1, 1.08, 0.88] });

export const belt = (color, y = 0.57, r = 0.375) =>
  mesh(new THREE.TorusGeometry(r, 0.052, 10, 40), color, {
    at: [0, y, 0], rotate: [Math.PI / 2, 0, 0], scale: [1.02, 0.9, 1] });

/** Put the joints together into a rig. */
export function assemble({ head, eyes, armL, armR, legL, legR, back = [], front = [], update }) {
  const body = group(null, ...back, ...front, head, armL, armR, legL, legR);
  return { root: group(null, body), body, head, eyes, armL, armR, legL, legR, update };
}
