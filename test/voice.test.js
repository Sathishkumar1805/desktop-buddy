'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  DEFAULT_HOTKEY, HOTKEY_CHOICES, isValidAccelerator, nextVoice, cleanTranscript, speechText,
  QUIET_RMS, audioLevel, whisperArgs, whisperCandidates, modelCandidates, setupSteps, MODEL_FILE,
} = require('../src/voice');

test('hotkeys: real accelerators pass, risky or odd ones do not', () => {
  for (const ok of [DEFAULT_HOTKEY, ...HOTKEY_CHOICES, 'Ctrl+Shift+F12', 'F5']) assert.ok(isValidAccelerator(ok), ok);
  for (const bad of ['', 'B', 'a', 'Ctrl+', 'Ctrl+Ctrl+B', 'Hyper+B', 'Ctrl+Alt+Shift+Foo', 5, null, 'Ctrl+'.repeat(20) + 'B']) {
    assert.ok(!isValidAccelerator(bad), String(bad));
  }
});

test('one hotkey walks idle, recording, processing', () => {
  let s = 'idle';
  s = nextVoice(s, 'hotkey'); assert.equal(s, 'recording');
  s = nextVoice(s, 'hotkey'); assert.equal(s, 'processing');
  s = nextVoice(s, 'replied'); assert.equal(s, 'speaking');
  s = nextVoice(s, 'spoken'); assert.equal(s, 'idle');
});

test('the hotkey cancels a reply in progress, and talking over the voice starts again', () => {
  assert.equal(nextVoice('processing', 'hotkey'), 'idle');
  assert.equal(nextVoice('speaking', 'hotkey'), 'recording');
  assert.equal(nextVoice('recording', 'timeout'), 'processing');
  assert.equal(nextVoice('idle', 'spoken'), 'idle'); // stray events change nothing
  for (const s of ['recording', 'processing', 'speaking']) assert.equal(nextVoice(s, 'cancel'), 'idle');
});

test('non-speech tags are removed from transcripts', () => {
  assert.equal(cleanTranscript(' [BLANK_AUDIO]\n'), '');
  assert.equal(cleanTranscript('(music) *clicks*'), '');
  assert.equal(cleanTranscript('  Hello [noise] there.\n'), 'Hello there.');
  assert.equal(cleanTranscript('...'), '');
});

test('spoken text has no emoji, markdown or links', () => {
  assert.equal(speechText('**Hi!** 😊 See https://x.com/a now'), 'Hi! See now');
  assert.equal(speechText('a'.repeat(500)).length, 400);
});

test('whisper arguments: text only, language follows the model', () => {
  const en = whisperArgs('/m/ggml-base.en.bin', '/t/a.wav');
  assert.deepEqual(en.slice(0, 4), ['-m', '/m/ggml-base.en.bin', '-f', '/t/a.wav']);
  assert.ok(en.includes('-nt') && en.join(' ').includes('-l en'));
  assert.ok(whisperArgs('/m/ggml-base.bin', '/t/a.wav').join(' ').includes('-l auto'));
});

test('where to look for whisper.cpp, on each system', () => {
  const mac = whisperCandidates('darwin', { pathDirs: ['/usr/bin'], dataDir: '/data' });
  assert.ok(mac.includes('/opt/homebrew/bin/whisper-cli') && mac.includes('/data/whisper/whisper-cli'));
  const win = whisperCandidates('win32', { pathDirs: ['C:\\Tools'], dataDir: 'C:\\Users\\a\\AppData\\Roaming\\Desktop Buddy' });
  assert.ok(win.includes('C:\\Tools\\whisper-cli.exe'));
  assert.ok(win.includes('C:\\Users\\a\\AppData\\Roaming\\Desktop Buddy\\whisper\\whisper-cli.exe'));
  assert.equal(whisperCandidates('darwin', { custom: '/x/w', dataDir: '/d' })[0], '/x/w');
  assert.equal(modelCandidates('darwin', { dataDir: '/data' })[0], `/data/models/${MODEL_FILE}`);
});

test('setup steps name only what is missing, and differ by system', () => {
  const opts = { platform: 'darwin', dataDir: '/data', chatModel: 'gemma4:12b', installed: ['qwen3:14b'] };
  const mac = setupSteps(['whisper', 'model'], opts).steps.join('\n');
  assert.match(mac, /brew install whisper-cpp/);
  assert.match(mac, /ggml-base\.en\.bin/);
  assert.doesNotMatch(mac, /Ollama|Microphone/i);
  const mic = setupSteps(['mic-denied'], opts).steps.join('\n');
  assert.match(mic, /System Settings/);
  assert.match(setupSteps(['ollama-model'], opts).steps.join('\n'), /ollama pull gemma4:12b.*qwen3:14b/);
  const win = setupSteps(['whisper', 'mic-denied'], { ...opts, platform: 'win32', dataDir: 'C:\\d' }).steps.join('\n');
  assert.match(win, /whisper-bin-x64\.zip/);
  assert.match(win, /Settings > Privacy/);
  assert.doesNotMatch(win, /brew/);
});

test('silent recordings are told apart from speech', () => {
  const { encodeWav } = require('../src/wav');
  const tone = (amp) => new Float32Array(16000).map((_, i) => Math.sin(i / 8) * amp);
  assert.equal(audioLevel(encodeWav([new Float32Array(16000)], 16000)), 0);
  assert.ok(audioLevel(encodeWav([tone(0.001)], 16000)) < QUIET_RMS); // faint hiss
  assert.ok(audioLevel(encodeWav([tone(0.2)], 16000)) > QUIET_RMS * 10); // talking
  assert.equal(audioLevel(new ArrayBuffer(10)), 0);
});
