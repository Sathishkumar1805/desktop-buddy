'use strict';
// Runs local programs: whisper.cpp to listen, and the system voice to speak.
// Audio only ever exists in a private temporary folder that is deleted right after use.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile, spawn } = require('node:child_process');
const { whisperArgs, cleanTranscript } = require('./voice');

const TEMP_PREFIX = 'desktop-buddy-voice-';

/** Write the recording to a private folder, run `use(file)`, and always delete it. */
async function withTempAudio(wavBytes, use) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), TEMP_PREFIX)); // owner-only by default
  try {
    const file = path.join(dir, 'recording.wav');
    fs.writeFileSync(file, Buffer.from(wavBytes), { mode: 0o600 });
    return await use(file);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Delete recordings left behind by a crash. Called at start-up. */
function sweepTempAudio() {
  for (const name of fs.readdirSync(os.tmpdir())) {
    if (name.startsWith(TEMP_PREFIX)) fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
  }
}

function transcribe({ program, model, wavPath, signal, timeoutMs = 60000 }) {
  return new Promise((resolve, reject) => {
    execFile(program, whisperArgs(model, wavPath),
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 1 << 20, signal },
      (error, stdout, stderr) => {
        if (error) {
          error.detail = String(stderr).slice(-300);
          reject(error);
        } else {
          resolve(cleanTranscript(stdout));
        }
      });
  });
}

/** The buddy's voice on macOS: a built-in robot voice. */
const ROBOT_VOICE = 'Zarvox';

/** Speak with the system voice (a robot voice on macOS). The text goes in on stdin, never into a command line. */
function speak(text, platform = process.platform) {
  let child;
  if (platform === 'darwin') {
    child = spawn('say', ['-v', ROBOT_VOICE], { stdio: ['pipe', 'ignore', 'ignore'] });
  } else if (platform === 'win32') {
    const script = '[Console]::InputEncoding = [Text.Encoding]::UTF8; Add-Type -AssemblyName System.Speech; '
      + '(New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak([Console]::In.ReadToEnd())';
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
      { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
  } else {
    return { done: Promise.resolve(), stop() {} };
  }
  const done = new Promise((resolve) => {
    child.on('error', resolve);
    child.on('close', resolve);
  });
  child.stdin.on('error', () => {});
  child.stdin.end(text);
  return { done, stop: () => child.kill() };
}

module.exports = { ROBOT_VOICE, TEMP_PREFIX, withTempAudio, sweepTempAudio, transcribe, speak };
