'use strict';
const path = require('node:path');
const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, powerMonitor, screen } = require('electron');
const HEROES = require('./heroes');
const reminders = require('./reminders');
const settings = require('./settings');
const chat = require('./chat');
const ollama = require('./ollama');
const { bubblePosition, clampToArea, homePosition, landingPosition, targetFor, step } = require('./follow');
const { startDrag, dragTo, isDoubleClick } = require('./drag');
const { initialState, requestWave, nextState, pollDelay } = require('./state');

const BASE_SIZE = { width: 160, height: 180 };
const BUBBLE_SIZE = { width: 220, height: 140 };
const CHAT_SIZE = { width: 300, height: 140 };
const BUBBLE_MS = 12000;

let prefs = { ...settings.DEFAULTS };
let prefsFile = '';
let size = { ...BASE_SIZE };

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
let bubble = null; // speech bubble window, created when first needed
let bubbleText = '';
let bubbleTimer = null;
let schedule = null;
let chatWin = null; // the typing box
let chatAbort = null; // cancels the reply in progress
let history = []; // this conversation, in memory only
let lastClickAt = 0;
let setupShown = false;

const heroName = () => HEROES.find((h) => h.id === prefs.hero).name;
const sizeFor = (name) => ({
  width: Math.round(BASE_SIZE.width * settings.SIZES[name]),
  height: Math.round(BASE_SIZE.height * settings.SIZES[name]),
});

/** Remember a choice and keep the tray in step with it. */
function choose(change) {
  prefs = { ...prefs, ...change };
  settings.save(prefsFile, prefs);
  if (tray) buildTrayMenu();
}

/** A transparent, click-through window that floats and never takes focus. */
function createOverlay(size, page) {
  const overlay = new BrowserWindow({
    ...size,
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
  overlay.setIgnoreMouseEvents(true);
  overlay.setAlwaysOnTop(true, 'screen-saver');
  if (process.platform === 'darwin') {
    overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  }
  overlay.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  overlay.webContents.on('will-navigate', (event) => event.preventDefault());
  overlay.loadFile(path.join(__dirname, page));
  return overlay;
}

/** Put the bubble next to the buddy and fill it in. */
function placeBubble() {
  if (!bubble || !bubbleText) return;
  const buddy = win.getBounds();
  const center = { x: buddy.x + buddy.width / 2, y: buddy.y + buddy.height / 2 };
  const area = screen.getDisplayNearestPoint({ x: Math.round(center.x), y: Math.round(center.y) }).workArea;
  const spot = bubblePosition(buddy, BUBBLE_SIZE, area);
  bubble.setBounds({ x: spot.x, y: spot.y, ...BUBBLE_SIZE });
  bubble.webContents.send('bubble:show', { text: bubbleText, below: spot.below });
}

/** Show text in the bubble. `ms` is how long it stays; null keeps it up until changed. */
function say(text, ms = BUBBLE_MS) {
  if (!win || !win.isVisible()) return;
  bubbleText = text;
  clearTimeout(bubbleTimer);
  if (ms) bubbleTimer = setTimeout(hush, ms);
  const reveal = () => {
    if (!bubble || !bubbleText) return;
    placeBubble();
    bubble.showInactive();
  };
  if (!bubble) {
    bubble = createOverlay(BUBBLE_SIZE, 'bubble.html');
    bubble.webContents.once('did-finish-load', reveal);
  } else if (!bubble.webContents.isLoading()) {
    reveal();
  }
}

function hush() {
  clearTimeout(bubbleTimer);
  bubbleText = '';
  if (bubble) bubble.hide();
}

/** Show a reminder and wave to draw the eye. */
function remind(kind) {
  state = requestWave(state, Date.now());
  poke();
  say(reminders.MESSAGES[kind]);
}

function checkReminders() {
  if (prefs.paused) return;
  const result = reminders.check(schedule, {
    now: Date.now(),
    idleS: powerMonitor.getSystemIdleTime(),
    blocked: !win || !win.isVisible() || Boolean(drag),
  });
  schedule = result.schedule;
  if (result.due) remind(result.due);
}

/** Count again from now, using the current reminder choices. */
function restartReminders() {
  const minutes = prefs.remindersOn ? prefs.reminderMinutes : 0;
  schedule = reminders.setMinutes(schedule, Date.now(), minutes);
}

/** ---- Local chat (optional) ---- */

function cancelChat() {
  if (chatAbort) chatAbort.abort();
  chatAbort = null;
}

function closeChatBox() {
  if (!chatWin || !chatWin.isVisible()) return;
  chatWin.hide();
  if (process.platform === 'darwin') {
    // Hand keyboard focus back to the previous app, then bring our (non-activating)
    // buddy windows back without taking focus again.
    app.hide();
    app.show();
  }
}

/** Explain what is missing, in plain steps. One box at a time. */
async function showSetup(kind, installed) {
  if (setupShown) return;
  setupShown = true;
  const { title, steps } = chat.setupSteps(kind, { model: prefs.chatModel, installed });
  await dialog.showMessageBox({
    type: 'info',
    title: 'Desktop Buddy chat',
    message: title,
    detail: steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
    buttons: ['OK'],
  });
  setupShown = false;
}

async function chatBoxInfo() {
  const status = await ollama.checkReady(ollama.BASE_URL, prefs.chatModel);
  if (!status.ok) {
    showSetup(status.kind, status.installed);
    return null;
  }
  return { hero: heroName(), model: prefs.chatModel, installed: status.installed };
}

/** Double-click: open the typing box above the buddy, if chat is ready. */
async function openChat() {
  if (!prefs.chatOn || !win || !win.isVisible()) return;
  const info = await chatBoxInfo();
  if (!info) return;
  if (!chatWin) {
    chatWin = new BrowserWindow({
      ...CHAT_SIZE,
      show: false,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    chatWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    chatWin.webContents.on('will-navigate', (event) => event.preventDefault());
    chatWin.on('blur', closeChatBox); // clicking elsewhere closes it
    chatWin.on('closed', () => { chatWin = null; });
    await chatWin.loadFile(path.join(__dirname, 'chatbox.html'));
  }
  const buddy = win.getBounds();
  const center = { x: Math.round(buddy.x + buddy.width / 2), y: Math.round(buddy.y + buddy.height / 2) };
  const spot = bubblePosition(buddy, CHAT_SIZE, screen.getDisplayNearestPoint(center).workArea);
  chatWin.setBounds({ x: spot.x, y: spot.y, ...CHAT_SIZE });
  hush();
  chatWin.webContents.send('chat:open', info);
  chatWin.show();
  chatWin.focus();
}

/** Send a message and stream the reply into the bubble. */
async function askBuddy(text) {
  cancelChat();
  const run = new AbortController();
  chatAbort = run;
  say('…', null); // shown while a big model loads
  try {
    const reply = await ollama.chat({
      model: prefs.chatModel,
      messages: chat.buildMessages(heroName(), history, text),
      signal: run.signal,
      onText: (so_far) => say(chat.fitReply(so_far), null),
    });
    history = chat.remember(history, text, reply);
    const shown = chat.fitReply(reply) || '…';
    say(shown, chat.replyHoldMs(shown));
  } catch (error) {
    if (run.signal.aborted) return;
    hush();
    if (error.kind === 'not-running' || error.kind === 'missing-model') {
      const status = await ollama.checkReady(ollama.BASE_URL, prefs.chatModel).catch(() => ({ installed: [] }));
      showSetup(error.kind, status.installed);
    } else {
      say("Hmm, I couldn't think of an answer. Try again?", 8000);
    }
  } finally {
    if (chatAbort === run) chatAbort = null;
  }
}

/** Turn chat on or off. Turning it on checks that Ollama and the model are there. */
async function setChat(on) {
  choose({ chatOn: on });
  if (!on) {
    cancelChat();
    closeChatBox();
    history = [];
    return;
  }
  const status = await ollama.checkReady(ollama.BASE_URL, prefs.chatModel);
  if (!status.ok) showSetup(status.kind, status.installed);
}

function setReminders(change) {
  choose(change);
  restartReminders();
  if (!prefs.remindersOn) hush();
}

function createWindow() {
  size = sizeFor(prefs.size);
  pos = homePosition(size, screen.getPrimaryDisplay().workArea);
  pos = restingSpot();
  const at = { x: Math.round(pos.x), y: Math.round(pos.y) };
  win = createOverlay({ ...size, ...at }, 'index.html');

  win.once('ready-to-show', () => {
    win.showInactive();
    wake();
  });
  win.on('closed', () => {
    stopLoop();
    win = null;
    hush();
    if (bubble) bubble.destroy();
    bubble = null;
  });
}

function moveTo(next) {
  pos = next;
  // setBounds, not setPosition: keeps the size fixed when crossing displays
  // with different scale factors on Windows.
  const bounds = { x: Math.round(pos.x), y: Math.round(pos.y), ...size };
  const current = win.getBounds();
  if (Object.keys(bounds).some((key) => bounds[key] !== current[key])) {
    win.setBounds(bounds);
    placeBubble();
  }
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
  cancelChat();
  hush(); // a click also dismisses a reminder or reply
  drag = startDrag(screen.getCursorScreenPoint(), pos);
  poke();
}

function release() {
  if (!drag) return;
  if (!drag.moved) {
    const now = Date.now();
    state = requestWave(state, now); // a single click waves
    if (isDoubleClick(lastClickAt, now)) openChat();
    lastClickAt = now;
  } else if (!prefs.follow) choose({ anchor: { x: Math.round(pos.x), y: Math.round(pos.y) } });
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
  if (prefs.paused) {
    park();
    return;
  }
  state = requestWave(state, last);
  tick();
}

/** Paused: stand on the resting spot, with no loop running and clicks passing through. */
function park() {
  stopLoop();
  drag = null;
  setCatching(false);
  hush();
  moveTo(restingSpot());
  state = { name: 'idle', waveAt: state.waveAt };
  send(false);
}

/** React now to a mode or monitor change instead of waiting for the next poll. */
function poke() {
  if (prefs.paused) {
    if (win && win.isVisible()) park();
    return;
  }
  if (!timer) return;
  stopLoop();
  last = Date.now() - 33;
  tick();
}

function setHero(id) {
  choose({ hero: id });
  win.webContents.send('buddy:hero', id);
  wake();
}

function setFollow(follow) {
  choose({ follow });
  if (!follow) facing = -1;
  lastActive = Date.now();
  poke();
}

function setPaused(paused) {
  choose({ paused });
  win.webContents.send('buddy:paused', paused);
  if (paused) {
    park();
    return;
  }
  restartReminders();
  wake();
}

/** Grow or shrink about the buddy's feet, so it stays where it stands. */
function setSize(name) {
  const next = sizeFor(name);
  const shift = (p) => ({
    x: Math.round(p.x + (size.width - next.width) / 2), y: Math.round(p.y + size.height - next.height),
  });
  pos = shift(pos);
  const anchor = prefs.anchor && shift(prefs.anchor);
  size = next;
  choose({ size: name, anchor });
  const center = { x: Math.round(pos.x + size.width / 2), y: Math.round(pos.y + size.height / 2) };
  moveTo(clampToArea(pos, size, screen.getDisplayNearestPoint(center).workArea));
  poke();
}

/** Only an installed app can register itself; from source it would register Electron. */
function setLoginItem(openAtLogin) {
  app.setLoginItemSettings({ openAtLogin });
  if (openAtLogin && !app.getLoginItemSettings().openAtLogin) {
    dialog.showErrorBox('Desktop Buddy', 'The system did not allow start at login. '
      + 'Add Desktop Buddy yourself in your system\'s login or startup apps settings.');
  }
  buildTrayMenu();
}

/** The spot the buddy stands on when it is not flying. */
function restingSpot() {
  if (!prefs.follow) {
    const { anchor } = prefs;
    if (!anchor) return homePosition(size, screen.getPrimaryDisplay().workArea);
    // Keep the drop spot on screen if monitors or the Dock change.
    return clampToArea(anchor, size, screen.getDisplayNearestPoint(anchor).workArea);
  }
  const center = { x: Math.round(pos.x + size.width / 2), y: Math.round(pos.y + size.height / 2) };
  return landingPosition(pos, size, screen.getDisplayNearestPoint(center).workArea);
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
    now, follow: prefs.follow, stillMs: now - lastActive, grounded, dragging: Boolean(drag),
  });

  let target = null;
  if (drag) {
    const area = screen.getDisplayNearestPoint(cursor).workArea;
    const held = dragTo(drag, cursor, pos, size, area);
    drag = held.drag;
    moveTo(held.pos);
  } else if (state.name === 'follow') {
    target = targetFor(cursor, size, screen.getDisplayNearestPoint(cursor).workArea);
    facing = cursor.x < pos.x + size.width / 2 ? -1 : 1;
  } else if (state.name === 'land') {
    target = rest;
  }
  let moving = false;
  if (target) {
    const next = step(pos, target, dt * settings.SPEEDS[prefs.speed]);
    moving = Math.hypot(next.x - pos.x, next.y - pos.y) > 0.3;
    moveTo(next);
  }

  send(moving);
  const near = !drag && probe(cursor);
  timer = setTimeout(tick, pollDelay(state.name, prefs.follow, near));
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
    hush();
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
      label: h.name, type: 'radio', checked: h.id === prefs.hero, click: () => setHero(h.id),
    })),
    { type: 'separator' },
    { label: 'Stay put', type: 'radio', checked: !prefs.follow, click: () => setFollow(false) },
    { label: 'Follow cursor', type: 'radio', checked: prefs.follow, click: () => setFollow(true) },
    { type: 'separator' },
    { label: 'Pause', type: 'checkbox', checked: prefs.paused, click: () => setPaused(!prefs.paused) },
    { label: 'Size', submenu: radios('size', { small: 'Small', medium: 'Medium', large: 'Large' }, setSize) },
    { label: 'Speed', submenu: radios('speed', { slow: 'Slow', normal: 'Normal', fast: 'Fast' },
      (speed) => choose({ speed })) },
    {
      label: 'Reminders',
      submenu: [
        { label: 'Reminders on', type: 'checkbox', checked: prefs.remindersOn,
          click: () => setReminders({ remindersOn: !prefs.remindersOn }) },
        { type: 'separator' },
        ...reminders.INTERVALS_MIN.map((minutes) => ({
          label: `Every ${minutes} minutes`,
          type: 'radio',
          checked: prefs.reminderMinutes === minutes,
          enabled: prefs.remindersOn,
          click: () => setReminders({ reminderMinutes: minutes }),
        })),
        { type: 'separator' },
        { label: 'Remind me now', enabled: !prefs.paused, click: () => remind('stretch') },
      ],
    },
    {
      label: app.isPackaged ? 'Start at login' : 'Start at login (installed app only)',
      type: 'checkbox',
      enabled: app.isPackaged,
      checked: app.isPackaged && app.getLoginItemSettings().openAtLogin,
      click: (item) => setLoginItem(item.checked),
    },
    { type: 'separator' },
    {
      label: 'Chat (local, uses Ollama)',
      submenu: [
        { label: 'Chat on', type: 'checkbox', checked: prefs.chatOn, click: () => setChat(!prefs.chatOn) },
        { label: `Model: ${prefs.chatModel}`, enabled: false },
        { label: 'Double-click your buddy to chat', enabled: false },
        { type: 'separator' },
        { label: 'Setup help…', click: async () => {
          const status = await ollama.checkReady(ollama.BASE_URL, prefs.chatModel);
          if (!status.ok) {
            showSetup(status.kind, status.installed);
            return;
          }
          dialog.showMessageBox({
            type: 'info', title: 'Desktop Buddy chat', buttons: ['OK'],
            message: 'Chat is ready', detail: `Ollama is running and "${prefs.chatModel}" is installed.`,
          });
        } },
      ],
    },
    { type: 'separator' },
    { label: visible ? `Hide ${heroName()}` : `Show ${heroName()}`, click: () => setVisible(!visible) },
    { type: 'separator' },
    { label: 'Quit Desktop Buddy', click: () => app.quit() },
  ]));
}

function radios(key, labels, pick) {
  return Object.entries(labels).map(([value, label]) => ({
    label, type: 'radio', checked: prefs[key] === value, click: () => pick(value),
  }));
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
      win.webContents.send('buddy:hero', prefs.hero);
      win.webContents.send('buddy:paused', prefs.paused);
      wake();
    });
    // Only our own page may report hits and presses.
    const own = (fn) => (event, ...args) => { if (win && event.sender === win.webContents) fn(...args); };
    ipcMain.on('buddy:hit', own((hit) => { if (!drag) setCatching(hit === true); }));
    ipcMain.on('buddy:press', own(press));
    ipcMain.on('buddy:release', own(release));
    const chatOnly = (fn) => (event, ...args) => { if (chatWin && event.sender === chatWin.webContents) fn(...args); };
    ipcMain.on('chat:close', chatOnly(closeChatBox));
    ipcMain.on('chat:send', chatOnly((text) => {
      if (typeof text !== 'string' || !text.trim()) return;
      closeChatBox();
      askBuddy(text.trim().slice(0, chat.MAX_INPUT));
    }));
    ipcMain.on('chat:model', chatOnly((name) => {
      const { chatModel } = settings.sanitize({ chatModel: name });
      if (chatModel !== prefs.chatModel) {
        history = []; // a different model, a fresh conversation
        choose({ chatModel });
      }
    }));
    prefsFile = path.join(app.getPath('userData'), 'settings.json');
    prefs = settings.load(prefsFile);
    schedule = reminders.createSchedule(Date.now());
    restartReminders();
    createWindow();
    createTray();
    setInterval(checkReminders, 1000);
    win.once('show', buildTrayMenu);
    // Re-park (or resume) when monitors, scaling or the Dock change.
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
      screen.on(event, poke);
    }
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', cancelChat);
}
