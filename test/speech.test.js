'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { encodeWav } = require('../src/wav');
const {
  TEMP_PREFIX, withTempAudio, sweepTempAudio, transcribe, parseVoices, groupVoices,
} = require('../src/speech');

test('WAV files have the right header and size', () => {
  const wav = new DataView(encodeWav([new Float32Array([0, 1, -1, 2]), new Float32Array([0.5])], 16000));
  const tag = (o) => String.fromCharCode(wav.getUint8(o), wav.getUint8(o + 1), wav.getUint8(o + 2), wav.getUint8(o + 3));
  assert.deepEqual([tag(0), tag(8), tag(36)], ['RIFF', 'WAVE', 'data']);
  assert.equal(wav.byteLength, 44 + 5 * 2);
  assert.equal(wav.getUint32(24, true), 16000);
  assert.equal(wav.getUint16(22, true), 1);
  assert.equal(wav.getInt16(44 + 2, true), 32767); // 1.0
  assert.equal(wav.getInt16(44 + 4, true), -32768); // -1.0
  assert.equal(wav.getInt16(44 + 6, true), 32767); // 2.0 is clipped, not wrapped
});

const leftovers = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith(TEMP_PREFIX));

test('the recording is deleted after use, and when use fails', async () => {
  const before = leftovers().length;
  let seen;
  await withTempAudio(new ArrayBuffer(8), async (file) => {
    seen = file;
    assert.ok(fs.existsSync(file));
    if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o077, 0, 'owner only');
  });
  assert.ok(!fs.existsSync(seen) && !fs.existsSync(path.dirname(seen)));
  await assert.rejects(withTempAudio(new ArrayBuffer(8), async (file) => { seen = file; throw new Error('boom'); }), /boom/);
  assert.ok(!fs.existsSync(seen));
  assert.equal(leftovers().length, before);
});

test('start-up removes recordings a crash left behind', () => {
  const stray = fs.mkdtempSync(path.join(os.tmpdir(), TEMP_PREFIX));
  fs.writeFileSync(path.join(stray, 'recording.wav'), 'x');
  sweepTempAudio();
  assert.ok(!fs.existsSync(stray));
});

test('transcribe runs the program with the right arguments and cleans its output', { skip: process.platform === 'win32' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fake-whisper-'));
  const program = path.join(dir, 'whisper-cli');
  fs.writeFileSync(program, '#!/bin/sh\necho "args: $*" >&2\nprintf " [BLANK_AUDIO]\\n Hello from the fake.\\n"\n', { mode: 0o755 });
  const text = await withTempAudio(encodeWav([new Float32Array(100)], 16000),
    (wavPath) => transcribe({ program, model: '/m/ggml-base.en.bin', wavPath }));
  assert.equal(text, 'Hello from the fake.');
  const failing = path.join(dir, 'broken');
  fs.writeFileSync(failing, '#!/bin/sh\necho "no model" >&2\nexit 3\n', { mode: 0o755 });
  await assert.rejects(transcribe({ program: failing, model: 'x', wavPath: 'y' }), (e) => /no model/.test(e.detail));
  fs.rmSync(dir, { recursive: true });
});

test('the macOS voice is a built-in robot voice that exists on this system', { skip: process.platform !== 'darwin' }, () => {
  const { execFileSync } = require('node:child_process');
  const { ROBOT_VOICE } = require('../src/speech');
  assert.match(execFileSync('say', ['-v', '?'], { encoding: 'utf8' }), new RegExp(`^${ROBOT_VOICE}\\s`, 'm'));
});

test('the voice list is read, with repeats removed and voices sorted into groups', () => {
  const text = [
    'Albert              en_US    # Hello! My name is Albert.',
    'Daniel (English (UK)) en_GB    # Hello! My name is Daniel.',
    'Daniel (English (UK)) en_GB    # Hello! My name is Daniel.',
    'Zarvox              en_US    # Hello! My name is Zarvox.',
    'Tara                en_IN    # Hello! My name is Tara.',
    'Amelie              fr_CA    # Bonjour!',
    'Ava (Premium)       en_US    # Hello! My name is Ava.',
    'not a voice line',
  ].join('\n');
  const voices = parseVoices(text);
  assert.deepEqual(voices.map((v) => v.name), ['Albert', 'Daniel (English (UK))', 'Zarvox', 'Tara', 'Amelie', 'Ava (Premium)']);
  const { fun, natural } = groupVoices(voices);
  assert.deepEqual(fun.map((v) => v.name), ['Albert', 'Zarvox']);
  assert.deepEqual(natural.map((v) => v.name), ['Ava (Premium)', 'Daniel (English (UK))', 'Tara'], 'nicer voices come first');
});

test('this Mac lists its voices', { skip: process.platform !== 'darwin' }, async () => {
  const { listVoices } = require('../src/speech');
  const voices = await listVoices();
  assert.ok(voices.some((v) => v.name === 'Zarvox'));
});
