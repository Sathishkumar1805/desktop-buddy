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

/** The buddy's voice on macOS when none is chosen: a built-in robot voice. */
const ROBOT_VOICE = 'Zarvox';

/** macOS novelty voices, shown in their own list. */
const FUN_VOICES = new Set([
  'Zarvox', 'Trinoids', 'Fred', 'Ralph', 'Junior', 'Whisper', 'Bubbles', 'Bad News', 'Good News',
  'Bahh', 'Boing', 'Bells', 'Cellos', 'Jester', 'Organ', 'Superstar', 'Wobble', 'Hysterical', 'Albert', 'Deranged',
]);

/** Read the lines of `say -v ?` into [{ name, locale }], one per voice name. */
function parseVoices(text) {
  const seen = new Set();
  const voices = [];
  for (const line of String(text).split('\n')) {
    const m = /^(.+?)\s+([a-z]{2,3}_[A-Z]{2,3})\s+#/.exec(line);
    if (!m || seen.has(m[1])) continue;
    seen.add(m[1]);
    voices.push({ name: m[1], locale: m[2] });
  }
  return voices;
}

/** Enhanced and Premium voices are the nicer ones. */
const isNice = (name) => /\((Premium|Enhanced)\)/.test(name);

/** Split voices into robot and fun ones, and natural English ones. */
function groupVoices(voices) {
  return {
    fun: voices.filter((v) => FUN_VOICES.has(v.name)),
    natural: voices.filter((v) => !FUN_VOICES.has(v.name) && v.locale.startsWith('en_'))
      .sort((a, b) => Number(isNice(b.name)) - Number(isNice(a.name))), // downloaded Enhanced and Premium voices first
  };
}

/** The installed voices, as [{ name, locale }]. Empty if they cannot be listed. */
function listVoices(platform = process.platform) {
  return new Promise((resolve) => {
    if (platform === 'darwin') {
      execFile('say', ['-v', '?'], { timeout: 5000, maxBuffer: 1 << 20 }, (error, stdout) => {
        resolve(error ? [] : parseVoices(stdout));
      });
    } else if (platform === 'win32') {
      const script = 'Add-Type -AssemblyName System.Speech; '
        + '(New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() '
        + '| ForEach-Object { $_.VoiceInfo.Name + "`t" + $_.VoiceInfo.Culture.Name }';
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
        { timeout: 15000, windowsHide: true, maxBuffer: 1 << 20 }, (error, stdout) => {
          resolve(error ? [] : String(stdout).split(/\r?\n/).filter(Boolean).map((line) => {
            const [name, locale = ''] = line.split('\t');
            return { name: name.trim(), locale: locale.trim().replace('-', '_') };
          }));
        });
    } else {
      resolve([]);
    }
  });
}

/**
 * Speak with a voice. `voice` is a name from listVoices, or '' for the default
 * (a robot voice on macOS, the system voice on Windows). The text goes in on
 * stdin, never into a command line.
 */
function speak(text, { voice = '', platform = process.platform } = {}) {
  let child;
  if (platform === 'darwin') {
    child = spawn('say', ['-v', voice || ROBOT_VOICE], { stdio: ['pipe', 'ignore', 'ignore'] });
  } else if (platform === 'win32') {
    const script = '[Console]::InputEncoding = [Text.Encoding]::UTF8; Add-Type -AssemblyName System.Speech; '
      + '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; '
      + 'if ($env:BUDDY_VOICE) { try { $s.SelectVoice($env:BUDDY_VOICE) } catch {} }; '
      + '$s.Speak([Console]::In.ReadToEnd())';
    child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
      { stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true, env: { ...process.env, BUDDY_VOICE: voice } });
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

module.exports = {
  ROBOT_VOICE, TEMP_PREFIX, withTempAudio, sweepTempAudio, transcribe, speak, listVoices, parseVoices, groupVoices,
};
