'use strict';
// Comet: masked flyer, purple and gold, orange cape. Placeholder 2D drawing;
// Step 2 replaces it with a Three.js renderer.

const W = 160;
const H = 180;
const FRAME_MS = 1000 / 30;
const canvas = document.getElementById('buddy');
const ctx = canvas.getContext('2d');

let motion = { moving: false, facing: 1 };
let visible = true;
let lastFrame = 0;
let handle = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Re-run when the window moves to a display with a different scale.
  matchMedia(`(resolution: ${dpr}dppx)`).addEventListener('change', resize, { once: true });
}

function shape(color, draw) {
  ctx.fillStyle = color;
  ctx.beginPath();
  draw();
  ctx.fill();
}

const circle = (x, y, r) => () => ctx.arc(x, y, r, 0, Math.PI * 2);
const oval = (x, y, rx, ry) => () => ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
const box = (x, y, w, h, r) => () => ctx.roundRect(x, y, w, h, r);

function draw(t) {
  const bob = Math.sin(t / (motion.moving ? 140 : 420)) * (motion.moving ? 4 : 3);
  const flap = Math.sin(t / (motion.moving ? 90 : 300)) * (motion.moving ? 10 : 4);
  const blink = t % 3800 < 130;

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, 90 + bob);
  ctx.scale(motion.facing, 1);
  if (motion.moving) ctx.rotate(0.14);

  // cape
  shape('#ff7a1a', () => {
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-55 - flap, 25, -44 - flap, 66);
    ctx.quadraticCurveTo(-10, 50 + flap / 2, 16, 62);
    ctx.lineTo(18, 0);
  });
  // legs and boots
  shape('#5b2a9d', box(-16, 40, 12, 24, 6));
  shape('#5b2a9d', box(4, 40, 12, 24, 6));
  shape('#f4c430', box(-18, 56, 16, 12, 6));
  shape('#f4c430', box(2, 56, 16, 12, 6));
  // body, belt, emblem
  shape('#6f36bd', box(-22, 2, 44, 46, 18));
  shape('#f4c430', box(-22, 34, 44, 7, 3));
  shape('#f4c430', circle(0, 18, 7));
  // arms
  shape('#6f36bd', oval(-27, 22, 7, 16));
  shape('#6f36bd', oval(27, 22, 7, 16));
  shape('#f4c430', circle(-28, 38, 7));
  shape('#f4c430', circle(28, 38, 7));
  // head, hair tuft, mask, eyes, mouth
  shape('#ffd3b0', circle(0, -28, 34));
  shape('#f4c430', () => {
    ctx.moveTo(-10, -58);
    ctx.quadraticCurveTo(8, -84, 26, -66);
    ctx.quadraticCurveTo(10, -68, 8, -58);
  });
  shape('#5b2a9d', box(-33, -42, 66, 22, 11));
  for (const x of [-12, 14]) {
    if (blink) {
      shape('#ffffff', box(x - 7, -32, 14, 3, 1.5));
    } else {
      shape('#ffffff', oval(x, -31, 8, 9));
      shape('#241338', circle(x + 1.5, -30, 4));
    }
  }
  ctx.strokeStyle = '#8a3b2a';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(3, -14, 8, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

function loop(now) {
  handle = requestAnimationFrame(loop);
  if (now - lastFrame < FRAME_MS - 1) return; // cap at 30 fps
  lastFrame = now;
  draw(now);
}

function update() {
  cancelAnimationFrame(handle);
  if (visible && !document.hidden) handle = requestAnimationFrame(loop);
}

window.deskPals.onMotion((next) => { motion = next; });
window.deskPals.onVisible((next) => { visible = next; update(); });
document.addEventListener('visibilitychange', update);
resize();
update();
window.deskPals.ready();
