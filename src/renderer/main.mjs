import { THREE } from './parts.mjs';
import { createComet } from './heroes/comet.mjs';
import { applyPose } from './rig.mjs';
import { ease, frameRate, pose } from './pose.mjs';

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

const hero = createComet();
scene.add(hero.root);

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
  applyPose(hero, pose(now, { travel, facing }));
  renderer.render(scene, camera);
  timer = setTimeout(frame, 1000 / frameRate(motion));
}

function update() {
  clearTimeout(timer);
  last = performance.now();
  if (visible && !document.hidden) frame();
}

window.deskPals.onMotion((next) => {
  const wake = next.moving && !motion.moving;
  motion = next;
  if (wake) update();
});
window.deskPals.onVisible((next) => { visible = next; update(); });
document.addEventListener('visibilitychange', update);
resize();
update();
window.deskPals.ready();
