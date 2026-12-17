// Fern: a gardener hero with a leaf hood.
import { THREE, ball, capsule, group, mesh, patch } from '../parts.mjs';
import { HEAD, HEAD_Y, arm, assemble, belt, cheeks, eye, leg, mouth, nose, onHead, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const LEAF = '#4caf50';
const MOSS = '#2f7d46';
const LIME = '#a5d65a';
const CLAY = '#c8693f';
const SOIL = '#6b4630';
const FACE = '#e0a47c';

/** A pointed leaf whose stem is at the origin and tip is along +y. */
function leaf(color, length, at, rotate) {
  const geometry = new THREE.SphereGeometry(0.5, 24, 16);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const pinch = 1 - Math.max(0, y) * 1.4;
    position.setXYZ(i, position.getX(i) * 0.6 * pinch * length, (y + 0.5) * length,
      position.getZ(i) * 0.16 * length);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, color, { at, rotate });
}

function hood() {
  // A sphere shell with a round opening for the face.
  const shell = patch(LEAF, HEAD * 1.09, Math.PI * 2, 0.95, Math.PI, { rotate: [Math.PI / 2, 0, 0] });
  const trim = mesh(new THREE.TorusGeometry(HEAD * 1.09 * Math.sin(0.95), 0.05, 10, 48), MOSS, {
    at: [0, 0, HEAD * 1.09 * Math.cos(0.95)] });
  return [shell, trim,
    leaf(MOSS, 0.55, [-0.52, 0.3, 0], [0, 0, 1.0]),
    leaf(MOSS, 0.55, [0.52, 0.3, 0], [0, 0, -1.0])];
}

function sprout() {
  return group([0, HEAD * 1.06, 0],
    capsule(MOSS, 0.028, 0.14, { at: [0, 0.08, 0] }),
    leaf(LIME, 0.3, [0, 0.16, 0], [0, 0, 1.0]),
    leaf(LIME, 0.3, [0, 0.16, 0], [0, 0, -1.0]));
}

export function createFern() {
  const eyes = [eye(-1), eye(1)];
  const top = sprout();
  const head = group([0, HEAD_Y, 0],
    ball(FACE, HEAD),
    ...hood(),
    ...[-1, 0, 1].map((s) => ball(SOIL, 0.14, { at: onHead(s * 0.3, 0.62, -0.05), scale: [1.3, 0.8, 0.8] })),
    ...eyes,
    nose(FACE),
    mouth(),
    ...cheeks('#e9806a'),
    ...[-0.62, -0.48, 0.48, 0.62].map((yaw, i) =>
      ball('#a8673f', 0.016, { at: onHead(yaw, -0.22 - (i % 2) * 0.05, 0.004) })),
    top);
  return assemble({
    head,
    eyes,
    armL: arm(-1, LEAF, FACE),
    armR: arm(1, LEAF, FACE),
    legL: leg(-1, SOIL, CLAY),
    legR: leg(1, SOIL, CLAY),
    front: [torso(LEAF), belt(SOIL, 0.6),
      // apron with a pocket and a seed packet
      // apron: bib, skirt, pocket and a seed leaf
      patch(CLAY, 0.442, 1.1, 0.75, 1.7, { at: [0, 0.76, 0], scale: [1, 1.08, 0.9] }),
      patch(CLAY, 0.446, 2.2, 1.65, 2.55, { at: [0, 0.76, 0], scale: [1, 1.08, 0.9] }),
      ball('#e08a58', 0.11, { at: [0, 0.48, 0.37], scale: [1.4, 0.8, 0.35] }),
      leaf(LIME, 0.18, [0.04, 0.5, 0.41], [0, 0, -0.4])],
    update(p) {
      const g = p.gesture?.name === 'quirk' ? envelope(p.gesture.p) : 0;
      top.scale.setScalar(1 + g * 0.6);
      top.rotation.z = Math.sin(p.t / 320) * (0.08 + g * 0.3);
    },
  });
}
