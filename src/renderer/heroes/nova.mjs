// Nova: a sky guardian in teal and white with a star-shaped hairstyle.
import { THREE, ball, capsule, group, mesh, patch } from '../parts.mjs';
import { HEAD, HEAD_Y, arm, assemble, belt, cheeks, eye, leg, mouth, nose, onHead, torso } from './common.mjs';
import { envelope } from '../pose.mjs';

const TEAL = '#138f93';
const WHITE = '#f4f7fb';
const HAIR = '#cfd8ff';
const GOLD = '#ffd54a';
const FACE = '#b9795a';

function star(color, outer, depth, extra) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? outer * 0.48 : outer;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: depth * 0.4, bevelThickness: depth * 0.4, bevelSegments: 2 });
  geometry.center();
  return mesh(geometry, color, { extra });
}

/** Five soft points fanned over the crown. */
function starHair() {
  return [-2, -1, 0, 1, 2].map((i) => {
    const a = i * 0.62;
    return mesh(new THREE.ConeGeometry(0.19, 0.46, 20), HAIR, {
      at: [Math.sin(a) * 0.64, Math.cos(a) * 0.64, -0.02], rotate: [0, 0, -a], scale: [1, 1, 0.7] });
  });
}

/** A hand with two fingers out, for the salute. */
function saluteArm() {
  const g = arm(1, TEAL, WHITE);
  g.add(...[-0.05, 0.05].map((x) => capsule(WHITE, 0.036, 0.11, { at: [x, -0.66, 0.02] })));
  return g;
}

export function createNova() {
  const eyes = [eye(-1), eye(1)];
  const head = group([0, HEAD_Y, 0],
    ball(FACE, HEAD),
    patch(HAIR, HEAD * 1.03, Math.PI * 2, 0, 0.92, { rotate: [-0.2, 0, 0] }),
    ...starHair(),
    ...eyes,
    nose(FACE),
    mouth(),
    ...cheeks('#e8806f'));
  const juggled = star(GOLD, 0.2, 0.06, { emissive: '#ffb300', emissiveIntensity: 0.55 });
  juggled.visible = false;
  const badge = star(GOLD, 0.11, 0.025);
  badge.position.set(0, 0.86, 0.41);
  return assemble({
    head,
    eyes,
    armL: arm(-1, TEAL, WHITE),
    armR: saluteArm(),
    legL: leg(-1, TEAL, WHITE),
    legR: leg(1, TEAL, WHITE),
    front: [torso(TEAL), belt(WHITE), badge,
      mesh(new THREE.TorusGeometry(0.24, 0.07, 12, 36), WHITE, {
        at: [0, 1.11, 0.02], rotate: [Math.PI / 2, 0, 0] }),
      juggled],
    update(p) {
      juggled.visible = p.gesture?.name === 'quirk';
      if (!juggled.visible) return;
      // Three tosses from hand to hand.
      const toss = p.gesture.p * 3;
      const u = toss % 1;
      const across = Math.floor(toss) % 2 ? 1 - u : u;
      juggled.position.set(-0.8 + across * 1.6, 0.85 + Math.sin(u * Math.PI) * 0.45, 0.6);
      juggled.rotation.z = p.t / 160;
      juggled.scale.setScalar(envelope(p.gesture.p));
    },
  });
}
