'use strict';
// Pure chat logic: no network, no Electron.

const DEFAULT_MODEL = 'gemma4:12b';
const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,99}$/;
const MAX_HISTORY = 8; // messages remembered (in memory only, never saved)
const MAX_INPUT = 500;
const MAX_REPLY_CHARS = 150; // what fits in the speech bubble

/** Ollama calls an untagged model name ":latest". */
function normalizeModel(name) {
  return name.includes(':') ? name : `${name}:latest`;
}

function hasModel(installed, wanted) {
  return installed.map(normalizeModel).includes(normalizeModel(wanted));
}

function systemPrompt(heroName) {
  return `You are ${heroName}, a tiny friendly hero who lives on the user's desktop. `
    + 'Reply in one or two short, warm sentences, under 30 words. No lists, no markdown, no emoji.';
}

/** The conversation to send: the persona, the recent past, and the new message. */
function buildMessages(heroName, history, text) {
  return [
    { role: 'system', content: systemPrompt(heroName) },
    ...history.slice(-MAX_HISTORY),
    { role: 'user', content: text },
  ];
}

function remember(history, userText, reply) {
  return [...history, { role: 'user', content: userText }, { role: 'assistant', content: reply }]
    .slice(-MAX_HISTORY);
}

/** Trim a reply so it fits the bubble, cutting at a word. */
function fitReply(text, max = MAX_REPLY_CHARS) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:]+$/, '')}…`;
}

/** How long a finished reply stays up: longer for longer text. */
function replyHoldMs(text) {
  return Math.min(20000, Math.max(8000, text.length * 90));
}

/** Split a stream of text into complete JSON lines. Keeps the unfinished end for next time. */
function createLineParser() {
  let rest = '';
  return (chunk) => {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    const out = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        out.push(JSON.parse(line));
      } catch {
        // A damaged line is skipped rather than ending the reply.
      }
    }
    return out;
  };
}

/** Plain steps for the user when chat cannot work yet. */
/**
 * Can the typing box open? Yes when Ollama is ready, and also when it is running
 * but the chosen model is missing while others are installed: the box has the
 * Model field, which is how the user picks one they have.
 */
function canOpenChatBox(status) {
  if (status.ok) return true;
  return status.kind === 'missing-model' && Array.isArray(status.installed) && status.installed.length > 0;
}

/**
 * Which installed model to use when the chosen one is missing: the smallest one
 * (fastest replies), skipping slow "thinking" models if there is another choice.
 */
function fallbackModel(installed) {
  const size = (name) => Number((/(\d+(?:\.\d+)?)b\b/i.exec(name) || [])[1]) || Infinity;
  const pool = installed.filter((name) => !/(^|[-:])r1\b/i.test(name));
  return [...(pool.length ? pool : installed)].sort((x, y) => size(x) - size(y))[0];
}

function setupSteps(kind, { model = DEFAULT_MODEL, installed = [] } = {}) {
  if (kind === 'not-running') {
    return {
      title: 'Chat needs Ollama running on this computer',
      steps: [
        'Install Ollama (free) from ollama.com.',
        'Open the Ollama app, or run "ollama serve" in a terminal.',
        `Download the chat model once (a large download, several GB): ollama pull ${model}`,
        'Double-click your buddy to chat.',
      ],
    };
  }
  const alternative = installed.length
    ? `Or use a model you already have (${installed.join(', ')}): type its name into the Model box in the chat window.`
    : 'You have no models installed yet, so this download is needed.';
  return {
    title: `Ollama is running, but "${model}" is not installed`,
    steps: [
      `Download it once (a large download, several GB): ollama pull ${model}`,
      alternative,
      'Then double-click your buddy to chat.',
    ],
  };
}

module.exports = {
  DEFAULT_MODEL, MODEL_PATTERN, MAX_INPUT, MAX_REPLY_CHARS,
  normalizeModel, hasModel, buildMessages, remember, fitReply, replyHoldMs, createLineParser, setupSteps, canOpenChatBox, fallbackModel,
};
