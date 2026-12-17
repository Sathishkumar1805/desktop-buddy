'use strict';
const path = require('node:path');
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen } = require('electron');
const HEROES = require('./heroes');
const { clampToArea, homePosition, landingPosition, targetFor, step } = require('./follow');
const { startDrag, dragTo } = require('./drag');
const { initialState, requestWave, nextState, pollDelay } = require('./state');

const SIZE = { width: 160, height: 180 };

let win = null;
let tray = null;
let timer = null;
let pos = null;
let last = 0;
let lastActive = 0;
let state = initialState(0);
let facing = -1; // look in toward the screen
let lastCursor = { x: 0, y: 0 };
let lastSent = '';
let drag = null; // set while the buddy is being held
let catching = false; // true while the cursor is over the character
let anchor = null; // where the buddy was dropped, for "Stay put"
let follow = false; // off by default: the buddy stays put
let hero = HEROES[0];

function createWindow() {
  pos = homePosition(SIZE, screen.getPrimaryDisplay().workArea);

  win = new BrowserWindow({
    ...SIZE,
    x: pos.x,
    y: pos.y,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    acceptFirstMouse: true, // the first click reaches the buddy
    alwaysOnTop: true,
    // An NSPanel can float over full-screen apps without activating this app.
    ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.setIgnoreMouseEvents(true);
  win.setAlwaysOnTop(true, 'screen-saver');
  if (process.platform === 'darwin') {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  }
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.once('ready-to-show', () => {
    win.showInactive();
    wake();
  });
  win.on('closed', () => {
    stopLoop();
    win = null;
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

function moveTo(next) {
  pos = next;
  // setBounds, not setPosition: keeps the size fixed when crossing displays
  // with different scale factors on Windows.
  const bounds = { x: Math.round(pos.x), y: Math.round(pos.y), ...SIZE };
  const current = win.getBounds();
  if (Object.keys(bounds).some((key) => bounds[key] !== current[key])) win.setBounds(bounds);
}

/** Clicks pass through everywhere except on the character. */
function setCatching(next) {
  if (next === catching) return;
  catching = next;
  win.setIgnoreMouseEvents(!catching);
}

/** Ask the renderer whether the cursor is on the character. Returns whether it is near. */
function probe(cursor) {
  const b = win.getBounds();
  const point = { x: cursor.x - b.x, y: cursor.y - b.y };
  const near = point.x >= 0 && point.y >= 0 && point.x < b.width && point.y < b.height;
  if (near) win.webContents.send('buddy:probe', point);
  else setCatching(false);
  return near;
}

function press() {
  if (!catching || drag) return;
  drag = startDrag(screen.getCursorScreenPoint(), pos);
  poke();
}

function release() {
  if (!drag) return;
  if (!drag.moved) state = requestWave(state, Date.now()); // a single click waves
  else if (!follow) anchor = { ...pos };
  drag = null;
  poke();
}

function send(moving) {
  const message = { state: state.name, waveAt: state.waveAt, moving, facing };
  const key = Object.values(message).join();
  if (key === lastSent) return;
  lastSent = key;
  win.webContents.send('buddy:motion', message);
}

/** Start the loop afresh, with a hello. */
function wake() {
  if (!win || !win.isVisible()) return;
  stopLoop();
  lastSent = '';
  drag = null;
  setCatching(false);
  lastCursor = screen.getCursorScreenPoint();
  last = lastActive = Date.now();
  state = requestWave(state, last);
  tick();
}

/** React now to a mode or monitor change instead of waiting for the next poll. */
function poke() {
  if (!timer) return;
  stopLoop();
  last = Date.now() - 33;
  tick();
}

function setHero(next) {
  hero = next;
  win.webContents.send('buddy:hero', hero.id);
  wake();
  buildTrayMenu();
}

function setFollow(next) {
  follow = next;
  if (!follow) facing = -1;
  lastActive = Date.now();
  poke();
  buildTrayMenu();
}

/** The spot the buddy stands on when it is not flying. */
function restingSpot() {
  if (!follow) {
    if (!anchor) return homePosition(SIZE, screen.getPrimaryDisplay().workArea);
    // Keep the drop spot on screen if monitors or the Dock change.
    const spot = { x: Math.round(anchor.x), y: Math.round(anchor.y) };
    return clampToArea(anchor, SIZE, screen.getDisplayNearestPoint(spot).workArea);
  }
  const center = { x: Math.round(pos.x + SIZE.width / 2), y: Math.round(pos.y + SIZE.height / 2) };
  return landingPosition(pos, SIZE, screen.getDisplayNearestPoint(center).workArea);
}

function tick() {
  const now = Date.now();
  const dt = Math.min(now - last, 100);
  last = now;

  const cursor = screen.getCursorScreenPoint();
  if (cursor.x !== lastCursor.x || cursor.y !== lastCursor.y) lastActive = now;
  lastCursor = cursor;

  const rest = restingSpot();
  const grounded = Math.hypot(rest.x - pos.x, rest.y - pos.y) < 0.5;
  state = nextState(state, {
    now, follow, stillMs: now - lastActive, grounded, dragging: Boolean(drag),
  });

  let target = null;
  if (drag) {
    const area = screen.getDisplayNearestPoint(cursor).workArea;
    const held = dragTo(drag, cursor, pos, SIZE, area);
    drag = held.drag;
    moveTo(held.pos);
  } else if (state.name === 'follow') {
    target = targetFor(cursor, SIZE, screen.getDisplayNearestPoint(cursor).workArea);
    facing = cursor.x < pos.x + SIZE.width / 2 ? -1 : 1;
  } else if (state.name === 'land') {
    target = rest;
  }
  let moving = false;
  if (target) {
    const next = step(pos, target, dt);
    moving = Math.hypot(next.x - pos.x, next.y - pos.y) > 0.3;
    moveTo(next);
  }

  send(moving);
  const near = !drag && probe(cursor);
  timer = setTimeout(tick, pollDelay(state.name, follow, near));
}

function stopLoop() {
  clearTimeout(timer);
  timer = null;
}

function setVisible(visible) {
  if (!win) return;
  if (visible) {
    win.showInactive();
    wake();
  } else {
    stopLoop();
    drag = null;
    setCatching(false);
    win.hide();
  }
  win.webContents.send('buddy:visible', visible);
  buildTrayMenu();
}

function buildTrayMenu() {
  const visible = Boolean(win && win.isVisible());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Desktop Buddy', enabled: false },
    { type: 'separator' },
    ...HEROES.map((h) => ({
      label: h.name, type: 'radio', checked: h === hero, click: () => setHero(h),
    })),
    { type: 'separator' },
    { label: 'Stay put', type: 'radio', checked: !follow, click: () => setFollow(false) },
    { label: 'Follow cursor', type: 'radio', checked: follow, click: () => setFollow(true) },
    { type: 'separator' },
    { label: visible ? `Hide ${hero.name}` : `Show ${hero.name}`, click: () => setVisible(!visible) },
    { type: 'separator' },
    { label: 'Quit Desktop Buddy', click: () => app.quit() },
  ]));
}

function createTray() {
  const mac = process.platform === 'darwin';
  const file = mac ? 'trayTemplate.png' : 'tray.png';
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', file));
  if (mac) icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('Desktop Buddy');
  buildTrayMenu();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    if (process.platform === 'darwin') app.dock.hide();
    ipcMain.on('buddy:ready', () => {
      win.webContents.send('buddy:hero', hero.id);
      wake();
    });
    // Only our own page may report hits and presses.
    const own = (fn) => (event, ...args) => { if (win && event.sender === win.webContents) fn(...args); };
    ipcMain.on('buddy:hit', own((hit) => { if (!drag) setCatching(hit === true); }));
    ipcMain.on('buddy:press', own(press));
    ipcMain.on('buddy:release', own(release));
    createWindow();
    createTray();
    win.once('show', buildTrayMenu);
    // Re-park (or resume) when monitors, scaling or the Dock change.
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
      screen.on(event, poke);
    }
  });
  app.on('window-all-closed', () => app.quit());
}
