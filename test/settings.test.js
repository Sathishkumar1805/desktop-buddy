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
    chatOn: true, chatModel: 'qwen3:14b', voiceOn: true, voiceHotkey: 'F9',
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

test('voice is off, with a hotkey, until you choose otherwise', () => {
  assert.equal(DEFAULTS.voiceOn, false);
  assert.equal(sanitize({ voiceHotkey: 'x' }).voiceHotkey, DEFAULTS.voiceHotkey);
  assert.equal(sanitize({ whisperPath: 'relative/path' }).whisperPath, '');
  assert.equal(sanitize({ whisperPath: '/opt/w/whisper-cli' }).whisperPath, '/opt/w/whisper-cli');
});

test('voice is off, with a hotkey, until you choose otherwise', () => {
  assert.equal(DEFAULTS.voiceOn, false);
  assert.equal(sanitize({ voiceHotkey: 'x' }).voiceHotkey, DEFAULTS.voiceHotkey);
  assert.equal(sanitize({ whisperPath: 'relative/path' }).whisperPath, '');
  assert.equal(sanitize({ whisperPath: '/opt/w/whisper-cli' }).whisperPath, '/opt/w/whisper-cli');
});

test('invalid values are replaced one by one', () => {
  const s = sanitize({ hero: 'nobody', size: 'toString', speed: 3, reminderMinutes: 1,
    follow: 'yes', anchor: { x: 'a', y: 2 }, paused: true, extra: 1, chatModel: 'a b', chatOn: 'sure' });
  assert.deepEqual(s, { ...DEFAULTS, paused: true });
});
