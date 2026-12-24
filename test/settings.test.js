'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DEFAULTS, sanitize, load, save } = require('../src/settings');

const file = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'buddy-')), 'settings.json');

test('saved choices come back', () => {
  const f = file();
  const chosen = { ...DEFAULTS, hero: 'zip', follow: true, size: 'large', speed: 'slow',
    paused: true, remindersOn: false, reminderMinutes: 60, anchor: { x: -300, y: 40 },
    chatOn: true, chatModel: 'qwen3:14b', voiceOn: true,
    whisperPath: '/opt/w/whisper-cli', whisperModel: '/opt/w/m.bin' };
  save(f, chosen);
  assert.deepEqual(load(f), chosen);
});

test('a missing or damaged file gives the defaults', () => {
  const f = file();
  assert.deepEqual(load(f), DEFAULTS);
  fs.writeFileSync(f, '{ not json');
  assert.deepEqual(load(f), DEFAULTS);
});

test('chat is off and uses the default model unless you choose otherwise', () => {
  assert.equal(DEFAULTS.chatOn, false);
  assert.equal(DEFAULTS.chatModel, 'gemma4:12b');
});

test('voice is off until you choose otherwise', () => {
  assert.equal(DEFAULTS.voiceOn, false);
  assert.equal('voiceHotkey' in DEFAULTS, false);
  assert.equal(sanitize({ whisperPath: 'relative/path' }).whisperPath, '');
  assert.equal(sanitize({ whisperPath: '/opt/w/whisper-cli' }).whisperPath, '/opt/w/whisper-cli');
});

test('invalid values are replaced one by one', () => {
  const s = sanitize({ hero: 'nobody', size: 'toString', speed: 3, reminderMinutes: 1,
    follow: 'yes', anchor: { x: 'a', y: 2 }, paused: true, extra: 1, chatModel: 'a b', chatOn: 'sure' });
  assert.deepEqual(s, { ...DEFAULTS, paused: true });
});

test('the speaking voice is a plain name, or empty for the default', () => {
  assert.equal(DEFAULTS.voice, '');
  assert.equal(sanitize({ voice: 'Daniel (English (UK))' }).voice, 'Daniel (English (UK))');
  assert.equal(sanitize({ voice: 'Zarvox; rm -rf /' }).voice, '');
  assert.equal(sanitize({ voice: 5 }).voice, '');
});

test('the new choices have safe defaults and reject bad values', () => {
  assert.equal(DEFAULTS.ollamaUrl, 'http://localhost:11434');
  assert.equal(DEFAULTS.moodsOn, true);
  assert.equal(DEFAULTS.gravity, true);
  assert.equal(sanitize({ gravity: 'no' }).gravity, true, 'junk falls back to the default');
  assert.equal(sanitize({ gravity: false }).gravity, false);
  for (const off of ['celebrateDownloads', 'saveChats', 'welcomed']) assert.equal(DEFAULTS[off], false, off);
  assert.equal(sanitize({ ollamaUrl: 'file:///etc/passwd' }).ollamaUrl, DEFAULTS.ollamaUrl);
  assert.equal(sanitize({ ollamaUrl: 'http://10.0.0.5:11434' }).ollamaUrl, 'http://10.0.0.5:11434');
  assert.equal(sanitize({ ollamaUrl: 'http://10.0.0.5:11434/path' }).ollamaUrl, DEFAULTS.ollamaUrl, 'only the plain address is kept');
  assert.equal(sanitize({ hero: 'custom-rusty' }).hero, 'custom-rusty');
  assert.equal(sanitize({ hero: 'custom-../x' }).hero, DEFAULTS.hero);
  assert.equal(sanitize({ saveChats: 'yes' }).saveChats, false);
});
