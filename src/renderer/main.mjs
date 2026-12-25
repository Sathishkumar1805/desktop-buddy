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
import { FLIP_MS, backflip, dance, dangle, doze, listen, ease, frameRate, gestureAt, pose, squash } from './pose.mjs';
import { applyDance, applyGesture } from './moves.mjs';
import { tint } from './tint.mjs';

const W = 160; // the camera's shape; the window may be any size with this ratio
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
let waveAt = -Infinity; // local clock time the latest wave began

// Sleepy "z"s that drift up beside the head.
function letterZ() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 52px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = '#ffffff';
  g.strokeText('z', 32, 30);
  g.fillStyle = '#5b3fa0';
  g.fillText('z', 32, 30);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  sprite.visible = false;
  return sprite;
}
const zs = [letterZ(), letterZ(), letterZ()];
scene.add(...zs);

function drift(now, k) {
  zs.forEach((z, i) => {
    const u = (now / 3600 + i / 3) % 1;
    z.visible = k > 0.5;
    z.position.set(0.7 + u * 0.45, 1.9 + u * 0.7, 0.3);
    z.scale.setScalar(0.22 + u * 0.25);
    z.material.opacity = Math.sin(u * Math.PI);
  });
}

/** Swap to a hero. */
function makeHero(spec) {
  const made = BUILDERS[spec.base || spec.id]();
  tint(made.root, { hue: spec.hue || 0, sat: spec.sat ?? 1, light: spec.light ?? 1 });
  return made;
}

function show(spec) {
  if (hero) scene.remove(hero.root);
  heroId = spec.base || spec.id; // the moves belong to the character it is built from
  hero = built[spec.id] ??= makeHero(spec);
  scene.add(hero.root);
}
show({ id: 'comet' });

let motion = { state: 'idle', waveAt: 0, moving: false, facing: -1 };
let sleepiness = 0;
let held = 0;
let listening = false;
let listened = 0;
let dancing = false;
let danced = 0;
let flipAt = -Infinity; // when the current backflip began
let landedAt = -Infinity;
let visible = true;
let paused = false;
let travel = 0;
let facing = 1;
let last = performance.now();
let timer = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  renderer.setPixelRatio(Math.min(dpr, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  // Re-run when the window moves to a display with a different scale.
  matchMedia(`(resolution: ${dpr}dppx)`).addEventListener('change', resize, { once: true });
}

// A timer, not requestAnimationFrame: rAF wakes on every display refresh
// (120 Hz on some screens) even when most frames are skipped.
function frame() {
  const now = performance.now();
  if (paused) {
    // One still frame, awake and at rest; nothing is scheduled.
    applyPose(hero, pose(1000, { travel: 0, facing: motion.facing })); // 0 would be mid-blink
    drift(now, 0);
    renderer.render(scene, camera);
    return;
  }
  const dt = Math.min(now - last, 100);
  last = now;
  travel = ease(travel, motion.moving ? 1 : 0, dt, 220);
  facing = ease(facing, motion.facing, dt, 160);
  sleepiness = ease(sleepiness, motion.state === 'sleep' ? 1 : 0, dt, 300);
  const resting = motion.state === 'wave' || motion.state === 'idle';
  const gesture = resting && !listening && !dancing ? gestureAt(now, waveAt) : null;
  let p = applyGesture(pose(now, { travel, facing }), heroId, gesture);
  p = doze(p, sleepiness);
  held = ease(held, motion.state === 'drag' ? 1 : 0, dt, 110);
  p = dangle(p, held);
  listened = ease(listened, listening ? 1 : 0, dt, 150);
  p = listen(p, listened);
  danced = ease(danced, dancing && !listening ? 1 : 0, dt, 180);
  p = applyDance(dance(p, danced), heroId, danced);
  p.squash = squash(now - landedAt);
  const flipK = (now - flipAt) / FLIP_MS;
  const flipping = flipK > 0 && flipK < 1;
  p = backflip(p, flipK);
  applyPose(hero, p);
  drift(now, sleepiness);
  renderer.render(scene, camera);
  const squashing = p.squash !== 1 || flipping;
  timer = setTimeout(frame, 1000 / frameRate({ state: motion.state, gesture: gesture || squashing || danced > 0.01 }));
}

function update() {
  clearTimeout(timer);
  last = performance.now();
  if (visible && !document.hidden) frame();
}

window.desktopBuddy.onMotion((next) => {
  if (next.waveAt !== motion.waveAt) waveAt = performance.now();
  if (motion.state === 'land' && next.state !== 'land' && next.state !== 'follow') {
    landedAt = performance.now();
  }
  const changed = next.state !== motion.state;
  motion = next;
  if (changed) update(); // switch frame rate at once
});
// Is this window point on the character? The shadow and "z"s do not count.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const shown = (object) => !object || (object.visible && shown(object.parent));
window.desktopBuddy.onProbe(({ x, y }) => {
  pointer.set((x / window.innerWidth) * 2 - 1, 1 - (y / window.innerHeight) * 2);
  raycaster.setFromCamera(pointer, camera);
  window.desktopBuddy.hit(raycaster.intersectObject(hero.root, true).some((h) => shown(h.object)));
});

// The main process moves the window; the page only reports press and release.
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  window.desktopBuddy.press();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, () => window.desktopBuddy.release());
}

window.desktopBuddy.onFlip(() => { flipAt = performance.now(); update(); });
window.desktopBuddy.onDancing((on) => { dancing = on; update(); });
window.desktopBuddy.onListening((on) => { listening = on; update(); });
window.desktopBuddy.onPaused((next) => { paused = next; update(); });
window.addEventListener('resize', () => { resize(); update(); });
window.desktopBuddy.onHero((spec) => { show(spec); update(); });
window.desktopBuddy.onVisible((next) => { visible = next; update(); });
document.addEventListener('visibilitychange', update);
resize();
update();
window.desktopBuddy.ready();
