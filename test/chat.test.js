'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MODEL_PATTERN, DEFAULT_MODEL, hasModel, buildMessages, remember, fitReply, replyHoldMs,
  createLineParser, setupSteps, canOpenChatBox, fallbackModel,
} = require('../src/chat');

test('the default model is the one in the spec', () => {
  assert.equal(DEFAULT_MODEL, 'gemma4:12b');
  assert.ok(MODEL_PATTERN.test(DEFAULT_MODEL));
});

test('model names: tags are optional, and odd input is refused', () => {
  assert.ok(hasModel(['gemma4:12b', 'qwen3:14b'], 'gemma4:12b'));
  assert.ok(hasModel(['llama3:latest'], 'llama3'));
  assert.ok(!hasModel(['gemma4:4b'], 'gemma4:12b'));
  for (const bad of ['', ' x', 'a b', '../x', 'x;rm', 'a'.repeat(101)]) assert.ok(!MODEL_PATTERN.test(bad), bad);
});

test('the request has the persona, recent history and the new message', () => {
  const history = Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
  const messages = buildMessages('Zip', history, 'hello');
  assert.equal(messages[0].role, 'system');
  assert.match(messages[0].content, /Zip/);
  assert.equal(messages.at(-1).content, 'hello');
  assert.equal(messages.length, 1 + 8 + 1);
});

test('history stays short', () => {
  let h = [];
  for (let i = 0; i < 20; i++) h = remember(h, `q${i}`, `a${i}`);
  assert.equal(h.length, 8);
  assert.equal(h.at(-1).content, 'a19');
});

test('replies are trimmed to fit the bubble, at a word', () => {
  assert.equal(fitReply('  Hi   there  '), 'Hi there');
  const long = fitReply('word '.repeat(100), 40);
  assert.ok(long.length <= 40 && long.endsWith('…') && !long.includes('wor…'));
  assert.ok(replyHoldMs('hi') < replyHoldMs('x'.repeat(200)));
});

test('the stream parser handles lines split across chunks and skips damage', () => {
  const feed = createLineParser();
  assert.deepEqual(feed('{"a":1}\n{"b"'), [{ a: 1 }]);
  assert.deepEqual(feed(':2}\nnot json\n\n{"c":3}\n'), [{ b: 2 }, { c: 3 }]);
  assert.deepEqual(feed('{"d":4}'), []); // not finished yet
});

test('setup steps are specific to what is missing', () => {
  const off = setupSteps('not-running', { model: 'gemma4:12b' });
  assert.match(off.steps.join('\n'), /ollama pull gemma4:12b/);
  assert.match(off.steps.join('\n'), /ollama serve/);
  const missing = setupSteps('missing-model', { model: 'gemma4:12b', installed: ['qwen3:14b'] });
  assert.match(missing.title, /gemma4:12b/);
  assert.match(missing.steps.join('\n'), /qwen3:14b/);
});

test('the chat box opens when the model is missing but others are installed', () => {
  assert.equal(canOpenChatBox({ ok: true, installed: ['a'] }), true);
  assert.equal(canOpenChatBox({ ok: false, kind: 'missing-model', installed: ['qwen3:14b'] }), true);
  assert.equal(canOpenChatBox({ ok: false, kind: 'missing-model', installed: [] }), false);
  assert.equal(canOpenChatBox({ ok: false, kind: 'not-running', installed: [] }), false);
});

test('fallback model is the smallest, avoids thinking models when it can', () => {
  assert.equal(fallbackModel(['deepseek-r1:14b', 'qwen3:14b']), 'qwen3:14b');
  assert.equal(fallbackModel(['qwen3.8:27b', 'deepseek-r1:14b', 'qwen3:14b']), 'qwen3:14b');
  assert.equal(fallbackModel(['deepseek-r1:14b']), 'deepseek-r1:14b');
});
