// Ember: a fox hero with a scarf.
import { THREE, ball, group, mesh } from '../parts.mjs';
import { HEAD, HEAD_Y, INK, arm, assemble, cheeks, eye, leg, onHead, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const FUR = '#f2702a';
const CREAM = '#fff0dc';
const DARK = '#5a2c22';
const SCARF = '#2bb3a3';

function ear(side) {
  const g = group([side * 0.34, 0.44, 0],
    mesh(new THREE.ConeGeometry(0.22, 0.46, 24), FUR, { at: [0, 0.2, 0], scale: [1, 1, 0.6] }),
    mesh(new THREE.ConeGeometry(0.12, 0.28, 24), CREAM, { at: [0, 0.17, 0.1], scale: [1, 1, 0.4] }),
    mesh(new THREE.ConeGeometry(0.085, 0.17, 24), DARK, { at: [0, 0.37, 0], scale: [1, 1, 0.65] }));
  g.rotation.z = -side * 0.35;
  return g;
}

/** A tail of overlapping balls along a curve, cream at the tip. */
function tail() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.5, -0.05, -0.25),
    new THREE.Vector3(-0.85, 0.25, -0.2), new THREE.Vector3(-0.85, 0.7, -0.1)]);
  const count = 40;
  return group([0, 0.55, -0.25], ...Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const r = 0.09 + Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.08)) * 0.17;
    return ball(t > 0.76 ? CREAM : FUR, r, { at: curve.getPoint(t).toArray() });
  }));
}

export function createEmber() {
  const eyes = [eye(-1), eye(1)];
  const ears = [ear(-1), ear(1)];
  const brush = tail();
  const head = group([0, HEAD_Y, 0],
    ball(FUR, HEAD),
    ...ears,
    ...[-1, 1].map((s) => ball(CREAM, 0.3, { at: onHead(s * 0.52, -0.42, -0.24), scale: [1.15, 0.85, 0.9] })),
    ball(CREAM, 0.24, { at: [0, -0.24, 0.5], scale: [1.1, 0.8, 0.9] }),
    ball(INK, 0.07, { at: [0, -0.17, 0.73], scale: [1.2, 0.85, 0.8] }),
    mesh(new THREE.TorusGeometry(0.07, 0.018, 8, 24, Math.PI * 0.8), DARK, {
      at: [0, -0.26, 0.715], rotate: [0.3, 0, Math.PI * 1.1] }),
    ...eyes,
    ...cheeks('#ff9d8a'));
  const end = group([0.2, 1.02, 0.36],
    ball(SCARF, 0.14, { at: [0, -0.16, 0], scale: [0.75, 1.6, 0.4] }));
  const scarf = [
    mesh(new THREE.TorusGeometry(0.3, 0.1, 14, 40), SCARF, {
      at: [0, 1.08, 0.02], rotate: [Math.PI / 2, 0, 0], scale: [1.05, 1, 1] }),
    ball(SCARF, 0.11, { at: [0.2, 1.04, 0.33] }), end];
  return assemble({
    head,
    eyes,
    armL: arm(-1, FUR, DARK),
    armR: arm(1, FUR, DARK),
    legL: leg(-1, FUR, DARK),
    legR: leg(1, FUR, DARK),
    back: [brush],
    front: [torso(FUR),
      ball(CREAM, 0.3, { at: [0, 0.72, 0.17], scale: [0.9, 1.1, 0.75] }),
      ...scarf],
    update(p) {
      const g = p.gesture;
      const twitch = g?.name === 'quirk' ? Math.sin(g.p * Math.PI * 12) * envelope(g.p) : 0;
      ears[0].rotation.z = 0.35 + twitch * 0.25;
      ears[1].rotation.z = -0.35 + twitch * 0.1;
      const wag = g?.name === 'wave' ? envelope(g.p) : 0;
      brush.rotation.z = Math.sin(p.t / 700) * 0.08 + Math.sin(p.t / 90) * 0.18 * wag;
      end.rotation.z = Math.sin(p.t / 400) * 0.1 + p.lean;
    },
  });
}
