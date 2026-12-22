'use strict';
// The only network code in the app. It talks to Ollama: on this computer by default,
// or at an address you choose (then your chats are sent to that machine).
const { createLineParser, hasModel } = require('./chat');

const BASE_URL = 'http://localhost:11434';
/** A web address for Ollama, reduced to scheme, host and port; null if it is not usable. */
function normalizeUrl(text) {
  if (typeof text !== 'string' || text.length > 200) return null;
  let url;
  try {
    url = new URL(/^[a-z]+:\/\//i.test(text.trim()) ? text.trim() : `http://${text.trim()}`);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !url.hostname) return null;
  return url.origin;
}

/** True when Ollama is on this same computer. */
function isLocalUrl(text) {
  const url = normalizeUrl(text);
  if (!url) return false;
  return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
}

const IDLE_MS = 120000; // give up if Ollama sends nothing for this long (a big model may need time to load)

class OllamaError extends Error {
  /** kind: 'not-running' | 'missing-model' | 'other' */
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

async function call(baseUrl, pathname, init, signal) {
  let res;
  try {
    res = await fetch(baseUrl + pathname, { ...init, signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new OllamaError('not-running', error.message);
  }
  return res;
}

async function errorFrom(res) {
  const body = await res.json().catch(() => ({}));
  const message = body.error || `Ollama answered ${res.status}`;
  return new OllamaError(res.status === 404 ? 'missing-model' : 'other', message);
}

async function listModels(baseUrl, signal) {
  const res = await call(baseUrl, '/api/tags', {}, signal);
  if (!res.ok) throw await errorFrom(res);
  const body = await res.json();
  return (body.models || []).map((m) => m.name);
}

/** { ok: true, installed } or { ok: false, kind, installed }. Never throws for setup problems. */
async function checkReady(baseUrl, model, signal) {
  try {
    const installed = await listModels(baseUrl, signal);
    return hasModel(installed, model)
      ? { ok: true, installed }
      : { ok: false, kind: 'missing-model', installed };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { ok: false, kind: error.kind || 'other', installed: [], message: error.message };
  }
}

/**
 * Stream a reply. `onText` gets the whole reply so far each time it grows.
 * Resolves with the final text.
 */
async function chat({ baseUrl = BASE_URL, model, messages, signal, onText = () => {}, idleMs = IDLE_MS }) {
  const inner = new AbortController();
  const forward = () => inner.abort();
  signal?.addEventListener('abort', forward);
  let idle;
  const touch = () => {
    clearTimeout(idle);
    idle = setTimeout(() => inner.abort(new OllamaError('other', 'Ollama stopped answering')), idleMs);
  };

  async function open(think) {
    const body = { model, messages, stream: true, options: { num_predict: 160, temperature: 0.8 } };
    if (think === false) body.think = false; // skip hidden "thinking" so replies are quick
    return call(baseUrl, '/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    }, inner.signal);
  }

  try {
    touch();
    let res = await open(false);
    if (res.status === 400) {
      // A model without a thinking mode may reject "think"; ask again without it.
      const text = await res.clone().text();
      if (/think/i.test(text)) res = await open(null);
    }
    if (!res.ok) throw await errorFrom(res);

    const parse = createLineParser();
    const decoder = new TextDecoder();
    let reply = '';
    for await (const chunk of res.body) {
      touch();
      for (const event of parse(decoder.decode(chunk, { stream: true }))) {
        if (event.error) throw new OllamaError('other', event.error);
        const piece = event.message?.content;
        if (piece) {
          reply += piece;
          onText(reply);
        }
      }
    }
    return reply.trim();
  } catch (error) {
    if (inner.signal.aborted && inner.signal.reason instanceof OllamaError) throw inner.signal.reason;
    throw error;
  } finally {
    clearTimeout(idle);
    signal?.removeEventListener('abort', forward);
  }
}

module.exports = { BASE_URL, normalizeUrl, isLocalUrl, OllamaError, listModels, checkReady, chat };
