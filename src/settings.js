'use strict';
// Saved choices. A missing or damaged file must never stop the app.
const fs = require('node:fs');
const path = require('node:path');
const HEROES = require('./heroes');
const { INTERVALS_MIN, DEFAULT_MIN } = require('./reminders');
const { DEFAULT_MODEL, MODEL_PATTERN } = require('./chat');
const { BASE_URL, normalizeUrl } = require('./ollama');

const SIZES = { small: 0.75, medium: 1, large: 1.35 };
const SPEEDS = { slow: 0.5, normal: 1, fast: 2 };

const DEFAULTS = Object.freeze({
  hero: HEROES[0].id,
  follow: false,
  anchor: null, // where the buddy was dropped
  gravity: true, // let go of the buddy in mid-air and it falls to the ground
  remindersOn: true,
  reminderMinutes: DEFAULT_MIN,
  paused: false,
  size: 'medium',
  speed: 'normal',
  chatOn: false, // optional, and off until you turn it on
  chatModel: DEFAULT_MODEL,
  ollamaUrl: BASE_URL, // where Ollama runs; this computer unless you say otherwise
  welcomed: false, // the first-run hello has been shown
  moodsOn: true, // morning hello, late-night and long-work nudges
  celebrateDownloads: false, // opt-in: watch the Downloads folder
  saveChats: false, // opt-in: keep conversations on this computer
  voiceOn: false, // optional, and off until you turn it on
  voice: '', // the speaking voice; empty means the default robot voice
  whisperPath: '', // empty means: look in the usual places
  whisperModel: '',
});

/** Keep what is valid in `raw`; use the default for everything else. */
function sanitize(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const pick = (key, ok) => (ok(value[key]) ? value[key] : DEFAULTS[key]);
  const flag = (v) => typeof v === 'boolean';
  const has = (table) => (v) => typeof v === 'string' && Object.hasOwn(table, v);
  const filePath = (v) => typeof v === 'string' && v.length < 500 && (v === '' || path.isAbsolute(v) || path.win32.isAbsolute(v));
  const { anchor } = value;
  return {
    hero: pick('hero', (v) => HEROES.some((h) => h.id === v) || (typeof v === 'string' && /^custom-[a-z0-9-]{1,40}$/.test(v))),
    follow: pick('follow', flag),
    anchor: Number.isFinite(anchor?.x) && Number.isFinite(anchor?.y)
      ? { x: anchor.x, y: anchor.y } : null,
    gravity: pick('gravity', flag),
    remindersOn: pick('remindersOn', flag),
    reminderMinutes: pick('reminderMinutes', (v) => INTERVALS_MIN.includes(v)),
    paused: pick('paused', flag),
    size: pick('size', has(SIZES)),
    speed: pick('speed', has(SPEEDS)),
    chatOn: pick('chatOn', flag),
    voiceOn: pick('voiceOn', flag),
    voice: pick('voice', (v) => typeof v === 'string' && v.length <= 80 && /^[\p{L}\p{N} .()'-]*$/u.test(v)),
    whisperPath: pick('whisperPath', filePath),
    whisperModel: pick('whisperModel', filePath),
    ollamaUrl: pick('ollamaUrl', (v) => normalizeUrl(v) === v),
    welcomed: pick('welcomed', flag),
    moodsOn: pick('moodsOn', flag),
    celebrateDownloads: pick('celebrateDownloads', flag),
    saveChats: pick('saveChats', flag),
    chatModel: pick('chatModel', (v) => typeof v === 'string' && MODEL_PATTERN.test(v)),
  };
}

function load(file) {
  try {
    return sanitize(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch {
    return sanitize(null);
  }
}

/** Write to a second file first, so a crash cannot leave half a file behind. */
function save(file, settings) {
  try {
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(sanitize(settings), null, 2));
    fs.renameSync(`${file}.tmp`, file);
  } catch (error) {
    console.error('Could not save settings:', error.message);
  }
}

module.exports = { SIZES, SPEEDS, DEFAULTS, sanitize, load, save };
