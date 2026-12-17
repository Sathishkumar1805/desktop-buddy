import { THREE } from './parts.mjs';
import { createComet } from './heroes/comet.mjs';
import { createFern } from './heroes/fern.mjs';
import { createPixel } from './heroes/pixel.mjs';
import { createTide } from './heroes/tide.mjs';
import { createEmber } from './heroes/ember.mjs';
import { createBolt } from './heroes/bolt.mjs';
import { createNova } from './heroes/nova.mjs';
import { createBramble } from './heroes/bramble.mjs';
import { createZip } from './heroes/zip.mjs';
import { applyPose } from './rig.mjs';
import { WAVE_MS, ease, frameRate, gestureAt, pose } from './pose.mjs';
import { applyGesture } from './moves.mjs';

const W = 160;
const H = 180;
const canvas = document.getElementById('buddy');
const renderer = new THREE.WebGLRenderer({
  canvas, alpha: true, antialias: true, powerPreference: 'low-power',
});
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(22, W / H, 0.1, 50);
camera.position.set(0, 1.7, 8.4);
camera.lookAt(0, 1.2, 0);

scene.add(new THREE.HemisphereLight('#ffffff', '#8b6fb8', 1.9));
const key = new THREE.DirectionalLight('#fff2dd', 1.7);
key.position.set(-2.5, 4, 4);
scene.add(key);
const rim = new THREE.DirectionalLight('#b9a2ff', 1.1);
rim.position.set(3, 2, -3);
scene.add(rim);

// A soft painted blob instead of shadow maps: much cheaper.
function blobShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(20, 10, 40, 0.35)');
  fade.addColorStop(1, 'rgba(20, 10, 40, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = -0.04;
  return plane;
}
scene.add(blobShadow());

const BUILDERS = {
  comet: createComet, fern: createFern, pixel: createPixel, tide: createTide, ember: createEmber,
  bolt: createBolt, nova: createNova, bramble: createBramble, zip: createZip,
};
const built = {};
let heroId = '';
let hero = null;
let waveAt = 0;

/** Swap to a hero and have it say hello. */
function show(id) {
  if (hero) scene.remove(hero.root);
  heroId = id;
  hero = built[id] ??= BUILDERS[id]();
  scene.add(hero.root);
  waveAt = performance.now();
}
show('comet');

let motion = { moving: false, facing: 1 };
let visible = true;
let travel = 0;
let facing = 1;
let last = performance.now();
let timer = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(Math.min(dpr, 2));
  renderer.setSize(W, H, false);
  // Re-run when the window moves to a display with a different scale.
  matchMedia(`(resolution: ${dpr}dppx)`).addEventListener('change', resize, { once: true });
}

// A timer, not requestAnimationFrame: rAF wakes on every display refresh
// (120 Hz on some screens) even when most frames are skipped.
function frame() {
  const now = performance.now();
  const dt = Math.min(now - last, 100);
  last = now;
  travel = ease(travel, motion.moving ? 1 : 0, dt, 220);
  facing = ease(facing, motion.facing, dt, 160);
  if (motion.moving) waveAt = now - WAVE_MS; // gestures wait until the flight ends
  const gesture = motion.moving ? null : gestureAt(now, waveAt);
  applyPose(hero, applyGesture(pose(now, { travel, facing }), heroId, gesture));
  renderer.render(scene, camera);
  timer = setTimeout(frame, 1000 / frameRate({ moving: motion.moving, gesture }));
}

function update() {
  clearTimeout(timer);
  last = performance.now();
  if (visible && !document.hidden) frame();
}

window.desktopBuddy.onMotion((next) => {
  const wake = next.moving && !motion.moving;
  motion = next;
  if (wake) update();
});
window.desktopBuddy.onHero((id) => { show(id); update(); });
window.desktopBuddy.onVisible((next) => {
  visible = next;
  if (next) waveAt = performance.now();
  update();
});
document.addEventListener('visibilitychange', update);
resize();
update();
window.desktopBuddy.ready();
