'use strict';
// A real-app smoke test: starts Desktop Buddy with its own empty data folder, drives it
// through the debugging ports, takes screenshots of the buddy and its bubble, and checks
// what they show. Needs a screen, so it is not part of `npm test`. Run: npm run smoke
// Pictures are written to smoke-output/ (ignored by git).
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'smoke-output');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'buddy-smoke-'));
const PAGE_PORT = 9411;
const MAIN_PORT = 9412;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let failures = 0;
const check = (ok, what, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures += 1;
};

/** A tiny DevTools-protocol client. */
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (message) => {
    const data = JSON.parse(message.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(data.error.message)); else resolve(data.result);
    } else if (data.method) {
      events.push(data);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    id += 1;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  return { send, events, close: () => ws.close() };
}

const json = async (port, route) => (await fetch(`http://127.0.0.1:${port}${route}`)).json();

async function waitFor(fn, what, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      const value = await fn();
      if (value) return value;
    } catch { /* not ready yet */ }
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await wait(250);
  }
}

/** Decode a PNG far enough to count visible pixels and fingerprint the picture. */
function readPng(buffer) {
  let pos = 8;
  let width = 0;
  let height = 0;
  const parts = [];
  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.toString('ascii', pos + 4, pos + 8);
    const body = buffer.subarray(pos + 8, pos + 8 + length);
    if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); }
    if (type === 'IDAT') parts.push(body);
    pos += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const bpp = 4; // the screenshots are 8-bit RGBA
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      line[x] = (line[x] + add) & 255;
    }
    line.copy(pixels, y * stride);
    prev = line;
  }
  let visible = 0;
  let hash = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] > 40) visible += 1;
  }
  for (let i = 0; i < pixels.length; i += 61) hash = (hash * 31 + pixels[i]) >>> 0;
  let edge = 0; // visible pixels on the outermost rows and columns: the buddy is cut off if any
  for (let x = 0; x < width; x++) {
    for (const y of [0, height - 1]) if (pixels[(y * width + x) * 4 + 3] > 40) edge += 1;
  }
  for (let y = 0; y < height; y++) {
    for (const x of [0, width - 1]) if (pixels[(y * width + x) * 4 + 3] > 40) edge += 1;
  }
  return { width, height, visible, hash, edge, pixels };
}

/** How different two same-size pictures are, as a share of pixels. */
function difference(a, b) {
  if (a.pixels.length !== b.pixels.length) return 1;
  let changed = 0;
  for (let i = 0; i < a.pixels.length; i += 4) {
    const d = Math.abs(a.pixels[i] - b.pixels[i]) + Math.abs(a.pixels[i + 1] - b.pixels[i + 1])
      + Math.abs(a.pixels[i + 2] - b.pixels[i + 2]) + Math.abs(a.pixels[i + 3] - b.pixels[i + 3]);
    if (d > 60) changed += 1;
  }
  return changed / (a.pixels.length / 4);
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  // SMOKE_APP=/path/to/binary tests an installed build instead of the source.
  const program = process.env.SMOKE_APP || require('electron');
  const app = spawn(program, [
    ...(process.env.SMOKE_APP ? [] : [root]), `--remote-debugging-port=${PAGE_PORT}`, `--inspect=${MAIN_PORT}`, `--user-data-dir=${dataDir}`,
  ], { env: { ...process.env, DESKTOP_BUDDY_TEST: '1' }, stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  app.stderr.on('data', (chunk) => { stderr += chunk; });

  const pages = {};
  let mainCdp;
  try {
    const mainTarget = await waitFor(async () => (await json(MAIN_PORT, '/json'))[0], 'the main-process debugger');
    mainCdp = await connect(mainTarget.webSocketDebuggerUrl);
    const evalMain = async (expression) => {
      const result = await mainCdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || 'main eval failed');
      return result.result.value;
    };
    await waitFor(() => evalMain('Boolean(globalThis.__buddyTest)'), 'the test hook');
    const info = () => evalMain('globalThis.__buddyTest.info()');
    const call = (code) => evalMain(`(async () => { ${code} })()`);

    // The buddy's own page, the first window the app opens.
    const heroPage = await waitFor(async () => (await json(PAGE_PORT, '/json')).find((t) => t.type === 'page' && t.url.endsWith('index.html')), 'the buddy window');
    pages.hero = await connect(heroPage.webSocketDebuggerUrl);
    await pages.hero.send('Runtime.enable');
    await pages.hero.send('Page.enable');
    await wait(2500); // the first wave and first frames

    const shot = async (name) => {
      const { data } = await pages.hero.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
      const png = Buffer.from(data, 'base64');
      fs.writeFileSync(path.join(outDir, `${name}.png`), png);
      return readPng(png);
    };

    // 1. A fresh start
    const start = await info();
    check(start.hero === 'comet', 'a fresh install starts with Comet', start.hero);
    check(start.heroes.length >= 12, 'the hero list includes the recoloured heroes', `${start.heroes.length} heroes`);
    const comet = await shot('01-comet');
    check(comet.visible > 4000, 'the hero is drawn on screen', `${comet.visible} visible pixels`);

    // 2. Every hero draws, and they look different
    const looks = [];
    for (const id of ['comet', 'fern', 'pixel', 'tide', 'ember', 'bolt', 'nova', 'bramble', 'zip', 'maple', 'frost', 'dusk']) {
      await call(`globalThis.__buddyTest.setHero('${id}')`);
      await wait(2600); // past the hello wave, into idle
      const picture = await shot(`hero-${id}`);
      looks.push({ id, picture });
    }
    for (const { id, picture } of looks) check(picture.visible > 3000, `${id} is drawn`, `${picture.visible} px`);
    const byId = Object.fromEntries(looks.map((l) => [l.id, l.picture]));
    for (const [recoloured, original] of [['maple', 'fern'], ['frost', 'ember'], ['dusk', 'zip']]) {
      check(difference(byId[recoloured], byId[original]) > 0.04, `${recoloured} is a different colour from ${original}`,
        `${(difference(byId[recoloured], byId[original]) * 100).toFixed(1)}% of pixels differ`);
    }
    check(new Set(looks.slice(0, 9).map((l) => l.picture.hash)).size === 9, 'the nine original heroes all look different');

    // 3. Dancing moves the picture; idling barely does
    await call("globalThis.__buddyTest.setHero('pixel')");
    await wait(2800);
    const still1 = await shot('dance-0-still-a');
    await wait(400);
    const still2 = await shot('dance-0-still-b');
    await call('globalThis.__buddyTest.setDance(true, 6000)');
    await wait(700);
    const dances = [];
    for (let i = 0; i < 4; i++) { dances.push(await shot(`dance-${i + 1}`)); await wait(270); }
    const danceMove = Math.max(...dances.slice(1).map((d) => difference(dances[0], d)));
    check(danceMove > 0.02, 'dancing visibly moves the hero', `${(danceMove * 100).toFixed(1)}% of pixels change between frames`);
    check(difference(still1, still2) < danceMove, 'dancing moves it more than standing still');
    check((await info()).menuDance === true, 'the app knows it is dancing');
    await call('globalThis.__buddyTest.setDance(false)');

    // 4. Speech bubble, in its own window
    const bubblePage = await (async () => {
      await call("globalThis.__buddyTest.say('Water break! Have a few sips.', 30000)");
      return waitFor(async () => (await json(PAGE_PORT, '/json')).find((t) => t.type === 'page' && t.url.endsWith('bubble.html')), 'the bubble window');
    })();
    pages.bubble = await connect(bubblePage.webSocketDebuggerUrl);
    await pages.bubble.send('Runtime.enable');
    const text = await waitFor(async () => {
      const r = await pages.bubble.send('Runtime.evaluate', { expression: "document.getElementById('bubble')?.innerText", returnByValue: true });
      return r.result.value && r.result.value.includes('Water break') ? r.result.value : null;
    }, 'the bubble text');
    check(text === 'Water break! Have a few sips.', 'the speech bubble shows the message', text);
    await pages.bubble.send('Page.enable');
    const bubbleShot = await pages.bubble.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    fs.writeFileSync(path.join(outDir, 'bubble.png'), Buffer.from(bubbleShot.data, 'base64'));
    await call('globalThis.__buddyTest.hush()');

    // 5. Notes and timers, handled without the model
    const replies = await call(`
      const t = globalThis.__buddyTest;
      return [t.runCommand(t.parseCommand('add milk to my list')), t.runCommand(t.parseCommand("what's on my list")),
              t.runCommand(t.parseCommand('remind me in ten minutes to call mum'))];`);
    check(replies[0] === 'Added milk to your list.', 'a note is added', replies[0]);
    check(replies[1] === 'On your list: milk.', 'the list is read back', replies[1]);
    check(/10 minutes to call mum/.test(replies[2]), 'a timer is set', replies[2]);
    check(fs.existsSync(path.join(dataDir, 'notes.json')), 'the list is saved in the data folder');

    // 6. The focus timer
    await call("globalThis.__buddyTest.startFocus('25-5')");
    const focus = (await info()).focus;
    check(focus && focus.phase === 'work' && focus.id === '25-5', 'the focus timer starts in the work phase');
    check(Math.abs(focus.phaseEnds - Date.now() - 25 * 60000) < 5000, 'the work phase lasts 25 minutes');
    await call('globalThis.__buddyTest.stopFocus()');

    // 6b. Letting go in mid-air: it falls, bounces and settles on the ground
    await call('globalThis.__buddyTest.dropFromHeight()');
    const heights = [];
    for (let i = 0; i < 40; i++) {
      const now = await info();
      heights.push(now.y);
      if (!now.falling) break;
      await wait(60);
    }
    const settled = await info();
    check(heights[0] < heights[heights.length - 1] - 100, 'a dropped buddy falls down the screen', `${Math.round(heights[0])} to ${Math.round(heights[heights.length - 1])}`);
    check(settled.falling === false, 'the fall ends');
    await wait(600);
    const ground = (await info()).y;
    check(Math.abs(ground - heights[heights.length - 1]) < 30, 'it stays on the ground after landing', `y ${Math.round(ground)}`);

    // 6c. A backflip stays inside the window and turns the buddy over
    await call("globalThis.__buddyTest.setHero('pixel')");
    await wait(3500); // past the hello wave, so the "before" picture is the standing pose
    const flat = await shot('flip-0-before');
    await call('globalThis.__buddyTest.backflip()');
    const flips = [];
    for (let i = 0; i < 10; i++) { flips.push(await shot(`flip-${i + 1}`)); await wait(40); }
    const flipDiff = Math.max(...flips.map((f) => difference(flat, f)));
    check(flipDiff > 0.1, 'a backflip changes the picture a lot', `${(flipDiff * 100).toFixed(0)}% of pixels`);
    const cutOff = Math.max(...flips.map((f) => f.edge));
    check(cutOff === 0, 'the buddy is never cut off at the edge of its window during a backflip', `${cutOff} edge pixels`);
    await wait(1200);
    const after = await shot('flip-11-after');
    // Idle breathing moves it a little, so compare with how far the flip itself went.
    const settle = difference(flat, after);
    check(settle < 0.2, 'it ends standing where it started',
      `${(settle * 100).toFixed(1)}% differ, against ${(flipDiff * 100).toFixed(0)}% mid-flip`);

    // 7. Sizes, pause, and clean behaviour
    await call("globalThis.__buddyTest.setSize('large')");
    await wait(600);
    check((await info()).size === 'large', 'the size can be changed');
    const heroErrors = pages.hero.events.filter((e) => e.method === 'Runtime.exceptionThrown'
      || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error'));
    check(heroErrors.length === 0, 'the buddy page logged no errors', heroErrors.map((e) => JSON.stringify(e.params).slice(0, 200)).join(' | '));
    check(!/TypeError|ReferenceError|Unhandled/.test(stderr), 'the main process logged no errors', stderr.split('\n').find((l) => /TypeError|ReferenceError|Unhandled/.test(l)) || '');
    const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8'));
    check(saved.size === 'large' && saved.hero === 'pixel', 'choices are saved to settings.json');
  } finally {
    for (const page of Object.values(pages)) page.close();
    if (mainCdp) mainCdp.close();
    app.kill('SIGTERM');
    await wait(500);
    if (app.exitCode === null) app.kill('SIGKILL');
    fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
  console.log(failures ? `\n${failures} check(s) failed. Pictures are in smoke-output/` : '\nAll checks passed. Pictures are in smoke-output/');
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error('Smoke test crashed:', error.message);
  process.exit(2);
});
