'use strict';
const path = require('node:path');
const { app, BrowserWindow, Menu, Tray, ipcMain, nativeImage, screen } = require('electron');
const { targetFor, step, pollDelay } = require('./follow');

const SIZE = { width: 160, height: 180 };

let win = null;
let tray = null;
let timer = null;
let pos = null;
let last = 0;
let lastActive = 0;
let lastCursor = { x: 0, y: 0 };
let lastMotion = '';

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  pos = { x: area.x + area.width - SIZE.width, y: area.y + area.height - SIZE.height };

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
    startFollowing();
  });
  win.on('closed', () => {
    stopFollowing();
    win = null;
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

function tick() {
  const now = Date.now();
  const dt = Math.min(now - last, 100);
  last = now;

  const cursor = screen.getCursorScreenPoint();
  const area = screen.getDisplayNearestPoint(cursor).workArea;
  const target = targetFor(cursor, SIZE, area);
  const next = step(pos, target, dt);
  const dx = next.x - pos.x;
  const moving = Math.hypot(dx, next.y - pos.y) > 0.3;
  pos = next;
  if (moving || cursor.x !== lastCursor.x || cursor.y !== lastCursor.y) lastActive = now;
  lastCursor = cursor;

  // setBounds, not setPosition: keeps the size fixed when crossing displays
  // with different scale factors on Windows.
  const bounds = { x: Math.round(pos.x), y: Math.round(pos.y), ...SIZE };
  const current = win.getBounds();
  if (Object.keys(bounds).some((key) => bounds[key] !== current[key])) win.setBounds(bounds);

  const motion = { moving, facing: cursor.x < pos.x + SIZE.width / 2 ? -1 : 1 };
  const key = `${motion.moving}:${motion.facing}`;
  if (key !== lastMotion) {
    lastMotion = key;
    win.webContents.send('buddy:motion', motion);
  }
  timer = setTimeout(tick, pollDelay(now - lastActive));
}

function startFollowing() {
  if (timer) return;
  last = lastActive = Date.now();
  timer = setTimeout(tick, 0);
}

function stopFollowing() {
  clearTimeout(timer);
  timer = null;
}

function setVisible(visible) {
  if (!win) return;
  if (visible) {
    win.showInactive();
    startFollowing();
  } else {
    stopFollowing();
    win.hide();
  }
  lastMotion = '';
  win.webContents.send('buddy:visible', visible);
  buildTrayMenu();
}

function buildTrayMenu() {
  const visible = Boolean(win && win.isVisible());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Desk Pals', enabled: false },
    { type: 'separator' },
    { label: visible ? 'Hide Comet' : 'Show Comet', click: () => setVisible(!visible) },
    { type: 'separator' },
    { label: 'Quit Desk Pals', click: () => app.quit() },
  ]));
}

function createTray() {
  const mac = process.platform === 'darwin';
  const file = mac ? 'trayTemplate.png' : 'tray.png';
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', file));
  if (mac) icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('Desk Pals');
  buildTrayMenu();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(() => {
    if (process.platform === 'darwin') app.dock.hide();
    ipcMain.on('buddy:ready', () => { lastMotion = ''; });
    createWindow();
    createTray();
    win.once('show', buildTrayMenu);
    screen.on('display-removed', () => { lastMotion = ''; });
  });
  app.on('window-all-closed', () => app.quit());
}
