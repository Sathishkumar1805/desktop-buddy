// Pixel: a robot hero with a screen for a face.
import { THREE, ball, capsule, group, mesh } from '../parts.mjs';
import { HEAD_Y, arm, assemble, belt, leg } from './common.mjs';

const SHELL = '#e8eef5';
const TEAL = '#14b8b0';
const STEEL = '#8c9bb0';
const SCREEN = '#10233a';
const GLOW = '#6ff5e6';

function roundedBox(color, w, h, d, r, options) {
  const geometry = new THREE.BoxGeometry(w, h, d, 12, 12, 12);
  const position = geometry.attributes.position;
  const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const v = new THREE.Vector3();
  const core = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    core.copy(v).clamp(inner.clone().negate(), inner);
    v.sub(core).setLength(r).add(core);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return mesh(geometry, color, options);
}

/** The face is drawn on a small canvas and only redrawn when it changes. */
function screenFace() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 88;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  let shown = '';

  function draw(face) {
    if (face === shown) return;
    shown = face;
    g.fillStyle = SCREEN;
    g.fillRect(0, 0, 128, 88);
    g.fillStyle = g.strokeStyle = GLOW;
    g.lineWidth = 8;
    g.lineCap = g.lineJoin = 'round';
    const line = (...points) => {
      g.beginPath();
      points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    };
    if (face.startsWith('load')) {
      const n = Number(face.slice(4));
      for (let i = 0; i < 3; i++) g.fillRect(34 + i * 24, i === n ? 34 : 42, 12, 12);
    } else {
      for (const x of [40, 88]) {
        if (face === 'happy') line([x - 12, 40], [x, 26], [x + 12, 40]);
        else if (face === 'blink') line([x - 10, 36], [x + 10, 36]);
        else g.fillRect(x - 9, 22, 18, 28);
      }
      line([48, 64], [56, 70], [72, 70], [80, 64]);
    }
    texture.needsUpdate = true;
  }

  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.55),
    new THREE.MeshBasicMaterial({ map: texture }));
  draw('open');
  return { panel, draw };
}

export function createPixel() {
  const face = screenFace();
  face.panel.position.z = 0.492;
  const tip = ball(GLOW, 0.085, { at: [0, 0.76, 0], extra: { emissive: GLOW, emissiveIntensity: 0.6 } });
  const head = group([0, HEAD_Y, 0],
    roundedBox(SHELL, 1.16, 0.98, 0.9, 0.24),
    roundedBox(SCREEN, 0.92, 0.66, 0.1, 0.05, { at: [0, -0.01, 0.43] }),
    face.panel,
    capsule(STEEL, 0.03, 0.22, { at: [0, 0.6, 0] }),
    tip,
    ...[-1, 1].map((s) => ball(TEAL, 0.17, { at: [s * 0.58, 0, 0], scale: [0.6, 1, 1] })));
  const light = ball(GLOW, 0.06, { at: [0, 0.78, 0.37], extra: { emissive: GLOW, emissiveIntensity: 0.5 } });
  return assemble({
    head,
    eyes: [], // the screen draws its own blink
    armL: arm(-1, STEEL, TEAL),
    armR: arm(1, STEEL, TEAL),
    legL: leg(-1, STEEL, TEAL),
    legR: leg(1, STEEL, TEAL),
    front: [roundedBox(SHELL, 0.72, 0.68, 0.6, 0.2, { at: [0, 0.78, 0] }),
      roundedBox(TEAL, 0.4, 0.26, 0.08, 0.04, { at: [0, 0.78, 0.29] }), light,
      belt(TEAL, 0.5, 0.3)],
    update(p) {
      const g = p.gesture?.name;
      if (g === 'wave') face.draw('happy');
      else if (g === 'quirk') face.draw(`load${Math.floor(p.t / 220) % 3}`);
      else face.draw(p.eyeOpen < 1 ? 'blink' : 'open');
      tip.scale.setScalar(1 + Math.max(0, Math.sin(p.t / 300)) * 0.2);
    },
  });
}
