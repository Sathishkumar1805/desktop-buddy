'use strict';
// Pure voice logic: states, hotkey rules, transcript clean-up, and setup steps.
const nodePath = require('node:path');

const DEFAULT_HOTKEY = 'CommandOrControl+Alt+B';
const HOTKEY_CHOICES = ['CommandOrControl+Alt+B', 'CommandOrControl+Shift+Space', 'CommandOrControl+Alt+Space', 'F9'];
const MAX_RECORD_MS = 20000;
const MIN_AUDIO_BYTES = 44 + 16000 * 2 * 0.4; // under 0.4 s is a stray key press
const MODEL_FILE = 'ggml-base.en.bin';
const MODEL_URL = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${MODEL_FILE}`;

const MODIFIERS = ['Command', 'Cmd', 'Control', 'Ctrl', 'CommandOrControl', 'CmdOrCtrl', 'Alt', 'Option', 'Shift', 'Super'];
const KEY = /^([A-Z0-9]|F([1-9]|1[0-9]|2[0-4])|Space|Tab|Enter|Up|Down|Left|Right|Home|End|PageUp|PageDown)$/;

/** An Electron accelerator such as "CommandOrControl+Alt+B". A lone F-key is allowed. */
function isValidAccelerator(text) {
  if (typeof text !== 'string' || text.length > 60) return false;
  const parts = text.split('+');
  const key = parts.pop();
  if (!KEY.test(key)) return false;
  if (parts.length === 0) return /^F\d/.test(key); // a plain letter would break typing
  return parts.every((p) => MODIFIERS.includes(p)) && new Set(parts).size === parts.length;
}

/**
 * idle -> recording -> processing -> speaking -> idle.
 * The hotkey starts, ends or cancels whatever is going on.
 */
const NEXT = {
  idle: { hotkey: 'recording' },
  recording: { hotkey: 'processing', timeout: 'processing', cancel: 'idle', failed: 'idle' },
  processing: { hotkey: 'idle', cancel: 'idle', failed: 'idle', replied: 'speaking' },
  speaking: { hotkey: 'recording', cancel: 'idle', spoken: 'idle' },
};

function nextVoice(state, event) {
  return NEXT[state]?.[event] ?? state;
}

const QUIET_RMS = 0.004; // about -48 dB: a silent room, not speech

/**
 * How loud a 16-bit WAV recording is (0 to 1, root mean square). Whisper
 * invents words such as "you" for silence, so quiet clips are skipped.
 */
function audioLevel(wav) {
  const bytes = new Uint8Array(wav);
  if (bytes.length <= 44) return 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = Math.floor((bytes.length - 44) / 2);
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const s = view.getInt16(44 + i * 2, true) / 32768;
    sum += s * s;
  }
  return Math.sqrt(sum / count);
}

/** Tags that Whisper writes for non-speech, like [BLANK_AUDIO] or (music). */
function cleanTranscript(raw) {
  const text = String(raw)
    .replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪[^♪]*♪/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /\p{L}/u.test(text) ? text : '';
}

/** What the system voice should say: no emoji, markdown or links. */
function speechText(reply, max = 400) {
  return reply
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '')
    .replace(/[*_`#>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

/** whisper.cpp arguments: text only, no timestamps. English-only models need "-l en". */
function whisperArgs(modelPath, wavPath) {
  const english = /\.en\./.test(nodePath.basename(modelPath));
  return ['-m', modelPath, '-f', wavPath, '-nt', '-np', '-l', english ? 'en' : 'auto'];
}

/** Places to look for the whisper.cpp program, best first. */
function whisperCandidates(platform, { custom = '', pathDirs = [], dataDir = '' }) {
  const p = platform === 'win32' ? nodePath.win32 : nodePath.posix;
  const ext = platform === 'win32' ? '.exe' : '';
  const dirs = [...pathDirs, ...(platform === 'darwin' ? ['/opt/homebrew/bin', '/usr/local/bin'] : [])];
  if (dataDir) dirs.push(p.join(dataDir, 'whisper'));
  const names = ['whisper-cli', 'whisper-cpp'].map((n) => n + ext);
  return [...(custom ? [custom] : []), ...dirs.flatMap((dir) => names.map((n) => p.join(dir, n)))];
}

function modelCandidates(platform, { custom = '', dataDir = '' }) {
  const p = platform === 'win32' ? nodePath.win32 : nodePath.posix;
  const dir = p.join(dataDir, 'models');
  return [...(custom ? [custom] : []), ...[MODEL_FILE, 'ggml-small.en.bin', 'ggml-base.bin', 'ggml-small.bin'].map((n) => p.join(dir, n))];
}

/**
 * Turn what is missing into plain steps. `gaps` holds any of
 * 'whisper', 'model', 'mic-denied', 'ollama-off', 'ollama-model'.
 */
function setupSteps(gaps, { platform, dataDir, chatModel, installed = [] }) {
  const win = platform === 'win32';
  const p = win ? nodePath.win32 : nodePath.posix;
  const modelPath = p.join(dataDir, 'models', MODEL_FILE);
  const steps = [];
  if (gaps.includes('whisper')) {
    steps.push(win
      ? `Get whisper.cpp for Windows: download the "whisper-bin-x64.zip" file from github.com/ggml-org/whisper.cpp/releases, and unzip it so that whisper-cli.exe is in ${p.join(dataDir, 'whisper')}`
      : 'Install whisper.cpp (it turns speech into text on this computer): brew install whisper-cpp');
  }
  if (gaps.includes('model')) {
    steps.push(win
      ? `Download the speech model once (about 150 MB) from ${MODEL_URL} and save it as ${modelPath}`
      : `Download the speech model once (about 150 MB): mkdir -p "${p.dirname(modelPath)}" && curl -L -o "${modelPath}" ${MODEL_URL}`);
  }
  if (gaps.includes('mic-denied')) {
    steps.push(win
      ? 'Allow the microphone: Settings > Privacy & security > Microphone, and turn on "Let desktop apps access your microphone".'
      : 'Allow the microphone: System Settings > Privacy & Security > Microphone, and switch on Desktop Buddy. Then try again.');
  }
  if (gaps.includes('ollama-off')) {
    steps.push('Install Ollama (free) from ollama.com and open it, or run "ollama serve". It writes the replies.');
  }
  if (gaps.includes('ollama-model')) {
    steps.push(`Download the chat model once (a large download): ollama pull ${chatModel}`
      + (installed.length ? `. Or type one you already have (${installed.join(', ')}) into the Model box of the chat window.` : ''));
  }
  steps.push('Then press the voice hotkey and talk.');
  return { title: 'Voice needs a few things first', steps };
}

module.exports = {
  DEFAULT_HOTKEY, HOTKEY_CHOICES, MAX_RECORD_MS, MIN_AUDIO_BYTES, MODEL_FILE, MODEL_URL,
  QUIET_RMS, audioLevel, isValidAccelerator, nextVoice, cleanTranscript, speechText, whisperArgs,
  whisperCandidates, modelCandidates, setupSteps,
};
