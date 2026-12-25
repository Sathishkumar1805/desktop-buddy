'use strict';
const path = require('node:path');
const fs = require('node:fs');
const {
  app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, powerMonitor, screen,
  session, shell, systemPreferences,
} = require('electron');
const HEROES = require('./heroes');
const reminders = require('./reminders');
const settings = require('./settings');
const chat = require('./chat');
const ollama = require('./ollama');
const voice = require('./voice');
const speech = require('./speech');
const moods = require('./moods');
const focus = require('./focus');
const commands = require('./commands');
const downloads = require('./downloads');
const { bubblePosition, clampToArea, homePosition, landingPosition, targetFor, step } = require('./follow');
const { startDrag, dragTo, isDoubleClick } = require('./drag');
const { startFall, fallStep } = require('./fall');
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
let falling = null; // set while it drops after being let go in mid-air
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
let voiceState = 'idle'; // idle, recording, processing, speaking
let recorder = null; // hidden window that holds the microphone while recording
let recordTimer = null;
let voiceAbort = null; // cancels transcribing
let speaker = null; // the system voice, while it talks
let sample = null; // a short try-out of a voice from the menu
let voices = []; // installed speaking voices, listed at start-up
let moodState = moods.createMoods(Date.now());
let lastMenuAt = 0;
let focusTimer = null; // the focus timer, while it runs
let notes = []; // the list "add milk to my list" builds, kept on this computer
let downloadWatcher = null;
const seenDownloads = new Set();
let promptWin = null; // the small box that asks for the Ollama address
let menuDance = false; // the Dance menu item is running
let danceTimer = null;
const DANCE_MS = 12000;

let heroList = [...HEROES]; // the built-in heroes, plus any from the heroes folder
const heroById = (id) => heroList.find((h) => h.id === id) || heroList[0];
const heroName = () => heroById(prefs.hero).name;
const heroSpec = (id) => {
  const h = heroById(id);
  return { id: h.id, base: h.base || h.id, hue: h.hue || 0, sat: h.sat ?? 1, light: h.light ?? 1 };
};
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

/** ---- Extras: hellos, focus timer, notes, saved chats, downloads ---- */

const dataFile = (name) => path.join(app.getPath('userData'), name);

function readJson(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(dataFile(name), 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(name, value) {
  try {
    fs.writeFileSync(dataFile(name), JSON.stringify(value), { mode: 0o600 });
  } catch (error) {
    console.error('Could not save', name, error.message);
  }
}

const textList = (value, max) => (Array.isArray(value)
  ? value.filter((x) => typeof x === 'string').slice(-max) : []);

function loadSaved() {
  notes = textList(readJson('notes.json', []), commands.MAX_LIST);
  if (prefs.saveChats) {
    const saved = readJson('chat-history.json', []);
    history = Array.isArray(saved)
      ? saved.filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string').slice(-8)
      : [];
  }
}

/** Wave and say something, to draw the eye. */
function nudge(text, ms = 9000) {
  state = requestWave(state, Date.now());
  poke();
  say(text, ms);
}

/** A backflip, unless the buddy is busy: held, falling, asleep, listening or paused. */
function backflip() {
  if (!win || !win.isVisible() || prefs.paused || drag || falling || voiceState === 'recording') return;
  if (state.name === 'sleep') state = requestWave(state, Date.now());
  win.webContents.send('buddy:flip');
}

/** Dance for a moment, with a message. */
function celebrate(text, ms = 6000) {
  nudge(text, 9000);
  backflip();
  setDance(true, ms);
}

function checkExtras() {
  if (prefs.paused) return;
  const now = Date.now();
  if (focusTimer && now - lastMenuAt > 60000) { lastMenuAt = now; buildTrayMenu(); } // keep "minutes left" fresh
  const blocked = !win || !win.isVisible() || Boolean(drag);
  if (prefs.moodsOn) {
    const result = moods.check(moodState, { now, idleS: powerMonitor.getSystemIdleTime(), blocked });
    moodState = result.moods;
    if (result.due) nudge(moods.MESSAGES[result.due]);
  }
  if (focusTimer && !blocked) {
    const result = focus.tick(focusTimer, now);
    focusTimer = result.timer;
    if (result.event) {
      const choice = focus.find(focusTimer.id);
      const minutes = result.event === 'break' ? choice.breakMin : choice.workMin;
      const text = focus.MESSAGES[result.event](minutes);
      if (result.event === 'break') celebrate(text, 8000); else nudge(text, 10000);
      buildTrayMenu();
    }
  }
}

function startFocus(id) {
  focusTimer = focus.start(id, Date.now());
  if (!focusTimer) return;
  nudge(focus.MESSAGES.start(focus.find(id).workMin), 8000);
  buildTrayMenu();
}

function stopFocus() {
  focusTimer = null;
  buildTrayMenu();
}

function firstRunHello() {
  if (prefs.welcomed) return;
  choose({ welcomed: true });
  const where = process.platform === 'darwin' ? 'the comet icon, top right' : 'the comet icon by the clock';
  setTimeout(() => nudge(`Hi! I'm ${heroName()}. Click to wave, drag me anywhere. My menu: ${where}.`, 15000), 3500);
}

/** Timers set by "remind me in 10 minutes". They live in memory, so quitting clears them. */
const timers = new Set();

function startTimer(ms, label) {
  const timer = setTimeout(() => {
    timers.delete(timer);
    const text = label ? `Time's up: ${label}` : "Time's up!";
    celebrate(text, 6000);
    if (prefs.voiceOn) speech.speak(text, { voice: chosenVoice() });
  }, ms);
  timers.add(timer);
}

/** Do a note or timer command. Returns what the buddy says back. */
function runCommand(command) {
  if (command.type === 'timer') {
    startTimer(command.ms, command.label);
    return `Okay! I will remind you in ${commands.describe(command.ms)}${command.label ? ` to ${command.label}` : ''}.`;
  }
  if (command.type === 'note') {
    notes = commands.addNote(notes, command.text);
    writeJson('notes.json', notes);
    return `Added ${command.text} to your list.`;
  }
  if (command.type === 'clear') {
    notes = [];
    writeJson('notes.json', notes);
    return 'Cleared your list.';
  }
  return commands.readList(notes);
}

function saveHistory() {
  if (prefs.saveChats) writeJson('chat-history.json', history);
}

function setSaveChats(on) {
  choose({ saveChats: on });
  if (on) {
    saveHistory();
  } else {
    fs.rmSync(dataFile('chat-history.json'), { force: true });
  }
}

function forgetChats() {
  history = [];
  fs.rmSync(dataFile('chat-history.json'), { force: true });
}

function stopDownloadWatch() {
  if (downloadWatcher) downloadWatcher.close();
  downloadWatcher = null;
}

function startDownloadWatch() {
  stopDownloadWatch();
  if (!prefs.celebrateDownloads) return;
  const dir = app.getPath('downloads');
  try {
    downloadWatcher = fs.watch(dir, (event, name) => {
      if (event === 'rename' && name) checkDownload(dir, String(name));
    });
    downloadWatcher.on('error', stopDownloadWatch);
  } catch (error) {
    console.error('Cannot watch Downloads:', error.message);
    downloadWatcher = null;
  }
}

function checkDownload(dir, name) {
  if (!downloads.looksFinished(name) || seenDownloads.has(name)) return;
  const file = path.join(dir, name);
  const size = () => {
    try { return fs.statSync(file).size; } catch { return -1; }
  };
  const before = size();
  setTimeout(() => {
    if (!downloads.shouldCelebrate(seenDownloads, name, before, size())) return;
    seenDownloads.add(name);
    celebrate(`Download finished: ${name.slice(0, 40)}`);
  }, 2000);
}

function setCelebrateDownloads(on) {
  choose({ celebrateDownloads: on });
  startDownloadWatch();
}

/** Ask where Ollama runs, in a small box of our own (Electron has no text prompt). */
function askOllamaAddress() {
  if (promptWin) {
    promptWin.focus();
    return;
  }
  const release = holdBuddyDown();
  promptWin = new BrowserWindow({
    width: 440, height: 230, title: 'Ollama address', resizable: false, minimizable: false,
    maximizable: false, fullscreenable: false, alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  promptWin.setMenu(null);
  promptWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  promptWin.webContents.on('will-navigate', (event) => event.preventDefault());
  promptWin.on('closed', () => { promptWin = null; release(); });
  promptWin.loadFile(path.join(__dirname, 'prompt.html'));
  promptWin.webContents.once('did-finish-load', () => {
    promptWin.webContents.send('prompt:open', { current: prefs.ollamaUrl, isLocal: ollama.isLocalUrl(prefs.ollamaUrl) });
  });
}

async function saveOllamaAddress(value) {
  const url = value === '' ? ollama.BASE_URL : ollama.normalizeUrl(value);
  if (!url) {
    promptWin.webContents.send('prompt:error', 'That does not look like a web address. Try http://192.168.1.20:11434');
    return;
  }
  if (!ollama.isLocalUrl(url)) {
    const { response } = await showBox({
      type: 'warning', title: 'Desktop Buddy chat', buttons: ['Use this address', 'Cancel'], defaultId: 1,
      message: 'Your chats will leave this computer',
      detail: `Messages you type or say will be sent to ${url}. Only use an Ollama you trust.`,
    });
    if (response !== 0 || !promptWin) return;
  }
  history = [];
  choose({ ollamaUrl: url });
  promptWin.close();
}

/** Help for getting nicer speaking voices, which the system downloads. */
async function niceVoicesHelp() {
  const mac = process.platform === 'darwin';
  const { response } = await showBox({
    type: 'info', title: 'Desktop Buddy voice', buttons: ['Open settings', 'Not now'], defaultId: 0,
    message: 'Get a nicer voice',
    detail: mac
      ? '1. In Accessibility, open Spoken Content, then System Voice, then Manage Voices.\n'
        + '2. Download an Enhanced or Premium voice (for example Ava or Zoe).\n'
        + '3. Come back to Voice > Speaking voice and choose it. If it is not listed, pick Refresh voice list.'
      : '1. In Speech settings, choose Add voices and install one.\n'
        + '2. Come back to Voice > Speaking voice and choose it. If it is not listed, pick Refresh voice list.',
  });
  if (response === 0) {
    shell.openExternal(mac ? 'x-apple.systempreferences:com.apple.Accessibility-Settings.extension' : 'ms-settings:speech')
      .catch(() => {});
  }
}

function refreshVoices() {
  speech.listVoices().then((list) => { voices = list; buildTrayMenu(); });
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

/**
 * Show a message box. The buddy floats at the "screen-saver" level, above dialogs,
 * so while a box is open the buddy and its bubble drop to a lower level; otherwise
 * the character can sit on top of the OK button and swallow the click.
 */
let boxesOpen = 0;
function floatBuddyAt(level) {
  for (const w of [win, bubble]) {
    if (w && !w.isDestroyed()) w.setAlwaysOnTop(true, level);
  }
}
/** Drop the buddy below boxes until the returned function is called. */
function holdBuddyDown() {
  boxesOpen += 1;
  floatBuddyAt('floating');
  let released = false;
  return () => {
    if (released) return;
    released = true;
    boxesOpen -= 1;
    if (boxesOpen === 0) floatBuddyAt('screen-saver');
  };
}
async function showBox(options) {
  const release = holdBuddyDown();
  try {
    return await dialog.showMessageBox(options);
  } finally {
    release();
  }
}

/** Explain what is missing, in plain steps. One box at a time. */
async function showSetup(kind, installed) {
  if (setupShown) return;
  setupShown = true;
  const { title, steps } = chat.setupSteps(kind, { model: prefs.chatModel, installed });
  await showBox({
    type: 'info',
    title: 'Desktop Buddy chat',
    message: title,
    detail: steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
    buttons: ['OK'],
  });
  setupShown = false;
}

async function chatBoxInfo() {
  const status = await ollama.checkReady(prefs.ollamaUrl, prefs.chatModel);
  if (!chat.canOpenChatBox(status)) {
    showSetup(status.kind, status.installed);
    return null;
  }
  if (!status.ok) {
    // The chosen model is missing but others are installed: switch to one of them
    // instead of failing on the first message. The Model box can still change it.
    history = [];
    choose({ chatModel: chat.fallbackModel(status.installed) });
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

/** Send a message and stream the reply into the bubble. Resolves with the reply, or null. */
async function askBuddy(text) {
  cancelChat();
  const command = commands.parseCommand(text);
  if (command) { // a note or timer: no need to ask the model
    const done = runCommand(command);
    say(chat.fitReply(done), chat.replyHoldMs(done));
    return done;
  }
  const run = new AbortController();
  chatAbort = run;
  say('…', null); // shown while a big model loads
  try {
    const reply = await ollama.chat({
      baseUrl: prefs.ollamaUrl,
      model: prefs.chatModel,
      messages: chat.buildMessages(heroName(), history, text),
      signal: run.signal,
      onText: (so_far) => say(chat.fitReply(so_far), null),
    });
    history = chat.remember(history, text, reply);
    saveHistory();
    const shown = chat.fitReply(reply) || '…';
    say(shown, chat.replyHoldMs(shown));
    return reply;
  } catch (error) {
    if (run.signal.aborted) return null;
    hush();
    if (error.kind === 'not-running' || error.kind === 'missing-model') {
      const status = await ollama.checkReady(prefs.ollamaUrl, prefs.chatModel).catch(() => ({ installed: [] }));
      showSetup(error.kind, status.installed);
    } else {
      say("Hmm, I couldn't think of an answer. Try again?", 8000);
    }
    return null;
  } finally {
    if (chatAbort === run) chatAbort = null;
  }
}

/** ---- Local voice (optional) ---- */

const dataDir = () => app.getPath('userData');
const firstThatExists = (list) => list.find((file) => fs.existsSync(file));

function findWhisper() {
  return firstThatExists(voice.whisperCandidates(process.platform, {
    custom: prefs.whisperPath,
    pathDirs: (process.env.PATH || '').split(path.delimiter).filter(Boolean),
    dataDir: dataDir(),
  }));
}

function findModel() {
  return firstThatExists(voice.modelCandidates(process.platform, { custom: prefs.whisperModel, dataDir: dataDir() }));
}

/**
 * What is missing before voice can work. Empty means ready.
 * The system asks for the microphone only when `askMic` is set (at the first
 * recording), and never while something else is still missing.
 */
async function voiceGaps({ askMic = false } = {}) {
  const gaps = [];
  let installed = [];
  if (!findWhisper()) gaps.push('whisper');
  if (!findModel()) gaps.push('model');
  const status = await ollama.checkReady(prefs.ollamaUrl, prefs.chatModel);
  if (!status.ok) {
    gaps.push(status.kind === 'not-running' ? 'ollama-off' : 'ollama-model');
    installed = status.installed;
  }
  if (process.platform === 'darwin') {
    let access = systemPreferences.getMediaAccessStatus('microphone');
    if (access === 'not-determined' && askMic && gaps.length === 0) {
      access = (await systemPreferences.askForMediaAccess('microphone')) ? 'granted' : 'denied';
    }
    if (access === 'denied' || access === 'restricted') gaps.push('mic-denied');
  }
  return { gaps, installed };
}

async function showVoiceSetup(gaps, installed) {
  if (setupShown) return;
  setupShown = true;
  const { title, steps } = voice.setupSteps(gaps, {
    platform: process.platform, dataDir: dataDir(), chatModel: prefs.chatModel, installed,
  });
  await showBox({
    type: 'info',
    title: 'Desktop Buddy voice',
    message: title,
    detail: steps.map((step, i) => `${i + 1}. ${step}`).join('\n'),
    buttons: ['OK'],
  });
  setupShown = false;
}

function setVoiceState(event) {
  const next = voice.nextVoice(voiceState, event);
  if (next === voiceState) return false;
  voiceState = next;
  if (win) win.webContents.send('buddy:listening', voiceState === 'recording');
  sendDancing();
  return true;
}

/** Dance from the menu for a while, and whenever the buddy speaks aloud. */
function sendDancing() {
  if (win) win.webContents.send('buddy:dancing', !prefs.paused && (menuDance || voiceState === 'speaking'));
}

function setDance(on, ms = DANCE_MS) {
  clearTimeout(danceTimer);
  menuDance = on && !prefs.paused;
  if (menuDance) {
    wake();
    danceTimer = setTimeout(() => setDance(false), ms);
  }
  sendDancing();
  if (tray) buildTrayMenu();
}

function closeRecorder() {
  clearTimeout(recordTimer);
  if (recorder) recorder.destroy(); // closing the window also releases the microphone
  recorder = null;
}

/** Stop everything voice is doing: recording, transcribing, thinking, speaking. */
/** The saved voice if it is still installed, otherwise the default ('' ). */
function chosenVoice() {
  return voices.some((v) => v.name === prefs.voice) ? prefs.voice : '';
}

/** Hear a voice from the menu. */
function trySpeakingVoice(name) {
  if (sample) sample.stop();
  if (speaker) { speaker.stop(); speaker = null; }
  sample = speech.speak(`Hi, I am ${heroName()}. Do you like my voice?`, { voice: name });
}

function voiceMenu() {
  const radio = (label, name) => ({
    label, type: 'radio', checked: prefs.voice === name,
    click: () => { choose({ voice: name }); trySpeakingVoice(name); },
  });
  const { fun, natural } = speech.groupVoices(voices);
  const items = [radio(process.platform === 'darwin' ? `Default (${speech.ROBOT_VOICE}, robot)` : 'Default (system voice)', '')];
  if (process.platform === 'darwin') {
    if (fun.length) items.push({ label: 'Robot and fun voices', submenu: fun.map((v) => radio(v.name, v.name)) });
    if (natural.length) items.push({ label: 'Natural voices', submenu: natural.map((v) => radio(`${v.name}  (${v.locale.replace('_', '-')})`, v.name)) });
  } else {
    items.push(...voices.map((v) => radio(v.name, v.name)));
  }
  return items;
}

function cancelVoice() {
  if (voiceAbort) voiceAbort.abort();
  voiceAbort = null;
  if (speaker) speaker.stop();
  speaker = null;
  closeRecorder();
  cancelChat();
  setVoiceState('cancel');
}

async function startRecording() {
  const { gaps, installed } = await voiceGaps({ askMic: true });
  if (gaps.length) {
    showVoiceSetup(gaps, installed);
    return;
  }
  if (!setVoiceState('toggle')) return;
  hush();
  recorder = new BrowserWindow({
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  recorder.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await recorder.loadFile(path.join(__dirname, 'recorder.html'));
  if (voiceState === 'recording' && recorder) recorder.webContents.send('rec:command', 'start');
}

function finishRecording() {
  if (!setVoiceState('toggle')) return;
  clearTimeout(recordTimer);
  say('Transcribing…', null);
  recorder?.webContents.send('rec:command', 'stop');
}

async function handleAudio(wav) {
  closeRecorder();
  if (voiceState !== 'processing') return;
  if (wav.byteLength < voice.MIN_AUDIO_BYTES || voice.audioLevel(wav) < voice.QUIET_RMS) {
    say("I didn't catch that. Double-click me, talk, then click me once when you are done.", 6000);
    setVoiceState('failed');
    return;
  }
  const run = new AbortController();
  voiceAbort = run;
  try {
    const text = await speech.withTempAudio(wav, (file) => speech.transcribe({
      program: findWhisper(), model: findModel(), wavPath: file, signal: run.signal,
    })); // the recording is deleted as soon as this returns
    if (run.signal.aborted) return;
    if (!text) {
      say("I didn't catch that. Try again?", 6000);
      setVoiceState('failed');
      return;
    }
    const reply = await askBuddy(text);
    if (run.signal.aborted || voiceState !== 'processing') return;
    const aloud = reply && voice.speechText(reply);
    if (!aloud) {
      setVoiceState('failed');
      return;
    }
    setVoiceState('replied');
    speaker = speech.speak(aloud, { voice: chosenVoice() });
    const mine = speaker;
    await mine.done;
    if (speaker === mine) {
      speaker = null;
      setVoiceState('spoken');
    }
  } catch (error) {
    if (run.signal.aborted) return;
    console.error('Voice failed:', error.message, error.detail || '');
    say("Sorry, I couldn't understand that audio.", 6000);
    setVoiceState('failed');
  } finally {
    if (voiceAbort === run) voiceAbort = null;
  }
}

function onTalk() {
  if (!prefs.voiceOn || prefs.paused || !win || !win.isVisible()) return;
  if (voiceState === 'recording') {
    finishRecording();
  } else if (voiceState === 'processing') {
    cancelVoice();
  } else {
    if (speaker) speaker.stop();
    speaker = null;
    startRecording();
  }
}

async function setVoice(on) {
  choose({ voiceOn: on });
  if (!on) {
    cancelVoice();
    return;
  }
  const { gaps, installed } = await voiceGaps();
  if (gaps.length) showVoiceSetup(gaps, installed);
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
  const status = await ollama.checkReady(prefs.ollamaUrl, prefs.chatModel);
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

let clickEndsTalk = false; // this press began while recording

function press() {
  if (!catching || drag) return;
  falling = null; // catch it mid-fall
  // While recording, a click ends the recording; anything else it interrupts.
  clickEndsTalk = voiceState === 'recording';
  if (menuDance) setDance(false); // a click stops the dance
  if (!clickEndsTalk) cancelVoice();
  hush(); // a click also dismisses a reminder or reply
  drag = startDrag(screen.getCursorScreenPoint(), pos);
  poke();
}

function release() {
  if (!drag) return;
  if (!drag.moved && clickEndsTalk) {
    onTalk(); // finishes the recording
    lastClickAt = 0;
  } else if (!drag.moved) {
    const now = Date.now();
    state = requestWave(state, now); // a single click waves
    if (Math.random() < 1 / 8) backflip(); // and now and then flips
    // Double-click: talk if voice is on, otherwise open the typing box.
    if (isDoubleClick(lastClickAt, now)) { if (prefs.voiceOn) onTalk(); else openChat(); }
    lastClickAt = now;
  } else if (!prefs.follow) {
    const ground = groundFor(pos);
    falling = prefs.gravity ? startFall(pos.y, ground.y) : null;
    // With gravity on, the anchor is the spot it lands on.
    choose({ anchor: { x: Math.round(pos.x), y: Math.round(prefs.gravity ? ground.y : pos.y) } });
  }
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
  falling = null;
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
  falling = null;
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
  win.webContents.send('buddy:hero', heroSpec(id));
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
  if (paused) setDance(false);
  win.webContents.send('buddy:paused', paused);
  if (paused) {
    cancelVoice();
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

/** Where the buddy stands when it is on the ground below `at`. */
function groundFor(at) {
  const center = { x: Math.round(at.x + size.width / 2), y: Math.round(at.y + size.height / 2) };
  return landingPosition(at, size, screen.getDisplayNearestPoint(center).workArea);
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
    now, follow: prefs.follow, stillMs: now - lastActive, grounded, dragging: Boolean(drag || falling),
  });

  let target = null;
  if (falling) {
    falling = fallStep(falling, dt);
    moveTo({ x: pos.x, y: falling.y });
    if (falling.landed) {
      falling = null;
      state = { ...state, name: 'land' }; // one frame of "landing", which makes it squash
    }
  } else if (drag) {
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

const heroItem = (h) => ({
  label: h.name, type: 'radio', checked: h.id === prefs.hero, click: () => setHero(h.id),
});

const HERO_FOLDER_NOTE = `Add a hero by saving a small file here, for example rusty.json:

{ "name": "Rusty", "base": "pixel", "hue": 40, "saturation": 1.1, "lightness": 1 }

base:       comet, fern, pixel, tide, ember, bolt, nova, bramble or zip
hue:        -180 to 180, how far to turn its colours around the colour wheel
saturation: 0.3 to 1.6 (1 keeps it)   lightness: 0.6 to 1.4 (1 keeps it)

Then choose "Reload heroes" under More heroes in the menu.
Skin, whites and dark outlines keep their colours.
`;

/** Read heroes from the heroes folder. A damaged file is skipped. */
function loadCustomHeroes() {
  const dir = dataFile('heroes');
  const found = [];
  try {
    fs.mkdirSync(dir, { recursive: true });
    const note = path.join(dir, 'README.txt');
    if (!fs.existsSync(note)) fs.writeFileSync(note, HERO_FOLDER_NOTE);
    for (const name of fs.readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.json')).slice(0, 30)) {
      try {
        const hero = HEROES.customHero(name, JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
        if (hero && !found.some((h) => h.id === hero.id)) found.push(hero);
      } catch {
        // skip a file that is not valid JSON
      }
    }
  } catch (error) {
    console.error('Cannot read the heroes folder:', error.message);
  }
  heroList = [...HEROES, ...found];
  if (!heroList.some((h) => h.id === prefs.hero)) choose({ hero: HEROES[0].id });
  if (win) win.webContents.send('buddy:hero', heroSpec(prefs.hero));
}

function openHeroesFolder() {
  loadCustomHeroes();
  shell.openPath(dataFile('heroes')).catch(() => {});
}

function buildTrayMenu() {
  const visible = Boolean(win && win.isVisible());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Desktop Buddy', enabled: false },
    { type: 'separator' },
    ...HEROES.ORIGINALS.map(heroItem),
    {
      label: 'More heroes',
      submenu: [
        ...HEROES.RECOLOURS.map(heroItem),
        ...(heroList.some((h) => h.custom) ? [{ type: 'separator' }, ...heroList.filter((h) => h.custom).map(heroItem)] : []),
        { type: 'separator' },
        { label: 'Open the heroes folder (add your own)…', click: openHeroesFolder },
        { label: 'Reload heroes', click: () => { loadCustomHeroes(); buildTrayMenu(); } },
      ],
    },
    { type: 'separator' },
    { label: 'Stay put', type: 'radio', checked: !prefs.follow, click: () => setFollow(false) },
    { label: 'Follow cursor', type: 'radio', checked: prefs.follow, click: () => setFollow(true) },
    { label: 'Fall when I let go', type: 'checkbox', checked: prefs.gravity, click: () => choose({ gravity: !prefs.gravity }) },
    { type: 'separator' },
    { label: menuDance ? 'Stop dancing' : 'Dance!', click: () => setDance(!menuDance) },
    { label: 'Backflip!', click: backflip },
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
      label: focusTimer ? `Focus timer (${focusTimer.phase === 'work' ? 'working' : 'break'}, ${focus.minutesLeft(focusTimer, Date.now())} min left)` : 'Focus timer',
      submenu: focusTimer
        ? [{ label: 'Stop the focus timer', click: stopFocus }]
        : focus.CHOICES.map((c) => ({ label: `Start: ${c.label}`, click: () => startFocus(c.id) })),
    },
    {
      label: 'Extras',
      submenu: [
        { label: 'Morning hello and late-night nudges', type: 'checkbox', checked: prefs.moodsOn,
          click: () => choose({ moodsOn: !prefs.moodsOn }) },
        { label: 'Celebrate finished downloads (watches Downloads)', type: 'checkbox', checked: prefs.celebrateDownloads,
          click: () => setCelebrateDownloads(!prefs.celebrateDownloads) },
        { type: 'separator' },
        { label: 'Say "remind me in 10 minutes to…", "add milk to my list" or "what\'s on my list"', enabled: false },
        { label: 'Clear my list', enabled: notes.length > 0, click: () => runCommand({ type: 'clear' }) },
      ],
    },
    {
      label: 'Chat (local, uses Ollama)',
      submenu: [
        { label: 'Chat on', type: 'checkbox', checked: prefs.chatOn, click: () => setChat(!prefs.chatOn) },
        { label: `Model: ${prefs.chatModel}`, enabled: false },
        { label: `Ollama: ${ollama.isLocalUrl(prefs.ollamaUrl) ? 'this computer' : prefs.ollamaUrl}`, enabled: false },
        { label: 'Change Ollama address…', click: askOllamaAddress },
        { label: 'Remember our chats (saved on this computer)', type: 'checkbox', checked: prefs.saveChats,
          click: () => setSaveChats(!prefs.saveChats) },
        { label: 'Forget our chats', click: forgetChats },
        { label: 'Double-click your buddy to type (when Voice is off)', enabled: false },
        { type: 'separator' },
        { label: 'Setup help…', click: async () => {
          const status = await ollama.checkReady(prefs.ollamaUrl, prefs.chatModel);
          if (!status.ok) {
            showSetup(status.kind, status.installed);
            return;
          }
          showBox({
            type: 'info', title: 'Desktop Buddy chat', buttons: ['OK'],
            message: 'Chat is ready', detail: `Ollama is running and "${prefs.chatModel}" is installed.`,
          });
        } },
      ],
    },
    {
      label: 'Voice (local, click to talk)',
      submenu: [
        { label: 'Voice on', type: 'checkbox', checked: prefs.voiceOn, click: () => setVoice(!prefs.voiceOn) },
        { label: 'Speaking voice', submenu: voiceMenu() },
        { label: 'Get nicer voices…', click: niceVoicesHelp },
        { label: 'Refresh voice list', click: refreshVoices },
        { label: 'Double-click your buddy, talk, click once to finish', enabled: false },
        { type: 'separator' },
        { label: 'Setup help…', click: async () => {
          const { gaps, installed } = await voiceGaps();
          if (gaps.length) {
            showVoiceSetup(gaps, installed);
            return;
          }
          showBox({
            type: 'info', title: 'Desktop Buddy voice', buttons: ['OK'], message: 'Voice is ready',
            detail: 'Double-click your buddy, talk, then click it once when you are done.',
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
      win.webContents.send('buddy:hero', heroSpec(prefs.hero));
      win.webContents.send('buddy:paused', prefs.paused);
      sendDancing();
      wake();
      firstRunHello();
    });
    // Only our own page may report hits and presses.
    const own = (fn) => (event, ...args) => { if (win && event.sender === win.webContents) fn(...args); };
    ipcMain.on('buddy:hit', own((hit) => { if (!drag) setCatching(hit === true); }));
    ipcMain.on('buddy:press', own(press));
    ipcMain.on('buddy:release', own(release));
    const chatOnly = (fn) => (event, ...args) => { if (chatWin && event.sender === chatWin.webContents) fn(...args); };
    const recOnly = (fn) => (event, ...args) => { if (recorder && event.sender === recorder.webContents) fn(...args); };
    ipcMain.on('rec:started', recOnly(() => {
      if (voiceState !== 'recording') return;
      say('Listening… click me when you are done.', null);
      recordTimer = setTimeout(finishRecording, voice.MAX_RECORD_MS);
    }));
    ipcMain.on('rec:failed', recOnly((name) => {
      closeRecorder();
      hush();
      setVoiceState('failed');
      console.error('Microphone failed:', name);
      showVoiceSetup(['mic-denied'], []);
    }));
    ipcMain.on('rec:audio', recOnly((wav) => handleAudio(wav)));
    ipcMain.on('prompt:submit', (event, value) => {
      if (!promptWin || event.sender !== promptWin.webContents) return;
      if (value === null) promptWin.close();
      else if (typeof value === 'string') saveOllamaAddress(value.slice(0, 200));
    });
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
    // Nothing may use the camera, microphone or anything else, except our own hidden
    // recorder window, and only for audio.
    const ours = (contents) => Boolean(recorder) && contents === recorder.webContents;
    session.defaultSession.setPermissionRequestHandler((contents, permission, allow, details) => {
      allow(permission === 'media' && ours(contents) && (details.mediaTypes || []).every((t) => t === 'audio'));
    });
    session.defaultSession.setPermissionCheckHandler((contents, permission) => permission === 'media' && ours(contents));
    speech.sweepTempAudio(); // recordings left by a crash
    prefsFile = path.join(app.getPath('userData'), 'settings.json');
    prefs = settings.load(prefsFile);
    schedule = reminders.createSchedule(Date.now());
    restartReminders();
    createWindow();
    createTray();
    speech.listVoices().then((list) => { voices = list; buildTrayMenu(); });
    setInterval(checkReminders, 1000);
    setInterval(checkExtras, 5000);
    loadSaved();
    loadCustomHeroes();
    startDownloadWatch();
    win.once('show', buildTrayMenu);
    // Re-park (or resume) when monitors, scaling or the Dock change.
    for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
      screen.on(event, poke);
    }
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', cancelVoice);
  // For `npm run smoke` only: lets the test script drive the running app.
  if (process.env.DESKTOP_BUDDY_TEST === '1') {
    globalThis.__buddyTest = {
      // Pick the buddy up to a third of the way up the screen and let go.
      dropFromHeight: () => {
        const area = screen.getPrimaryDisplay().workArea;
        drag = null;
        moveTo({ x: pos.x, y: area.y + area.height * 0.1 });
        const ground = groundFor(pos);
        falling = startFall(pos.y, ground.y);
        choose({ anchor: { x: Math.round(pos.x), y: Math.round(ground.y) } });
        poke();
      },
      backflip, setHero, setDance, startFocus, stopFocus, say, hush, runCommand, setSize, wake,
      parseCommand: commands.parseCommand,
      info: () => ({
        hero: prefs.hero, size: prefs.size, paused: prefs.paused, menuDance, focus: focusTimer,
        bubble: bubbleText, falling: Boolean(falling), y: pos.y, notes, heroes: heroList.map((h) => h.id), voices: voices.length,
        window: win && win.getBounds(), userData: app.getPath('userData'),
      }),
    };
  }
}
