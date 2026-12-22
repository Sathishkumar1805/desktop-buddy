'use strict';
// Talks to a small fake Ollama on a random local port. Nothing leaves this computer.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { chat, checkReady, OllamaError } = require('../src/ollama');

function fake(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    resolve({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() });
  }));
}

const lines = (...events) => events.map((e) => `${JSON.stringify(e)}\n`).join('');
const piece = (content, done = false) => ({ message: { role: 'assistant', content }, done });

test('streams a reply and reports growth, even when chunks split lines', async () => {
  let seen;
  const srv = await fake((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      seen = JSON.parse(body);
      const text = lines(piece('Hel'), piece('lo '), piece('there'), piece('', true));
      res.write(text.slice(0, 20));
      setTimeout(() => { res.end(text.slice(20)); }, 20);
    });
  });
  const grown = [];
  const reply = await chat({ baseUrl: srv.url, model: 'm', messages: [{ role: 'user', content: 'hi' }], onText: (t) => grown.push(t) });
  srv.close();
  assert.equal(reply, 'Hello there');
  assert.deepEqual(grown, ['Hel', 'Hello ', 'Hello there']);
  assert.equal(seen.stream, true);
  assert.equal(seen.model, 'm');
  assert.equal(seen.think, false);
});

test('retries without "think" for a model that rejects it', async () => {
  const asked = [];
  const srv = await fake((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const sent = JSON.parse(body);
      asked.push('think' in sent);
      if ('think' in sent) {
        res.writeHead(400).end(JSON.stringify({ error: '"m" does not support thinking' }));
      } else {
        res.end(lines(piece('ok', true)));
      }
    });
  });
  assert.equal(await chat({ baseUrl: srv.url, model: 'm', messages: [] }), 'ok');
  srv.close();
  assert.deepEqual(asked, [true, false]);
});

test('a missing model is reported as such', async () => {
  const srv = await fake((req, res) => res.writeHead(404).end(JSON.stringify({ error: "model 'x' not found" })));
  await assert.rejects(chat({ baseUrl: srv.url, model: 'x', messages: [] }),
    (e) => e instanceof OllamaError && e.kind === 'missing-model' && /not found/.test(e.message));
  srv.close();
});

test('nothing listening means "not running"', async () => {
  const srv = await fake(() => {});
  const url = srv.url;
  srv.close();
  await assert.rejects(chat({ baseUrl: url, model: 'x', messages: [] }), (e) => e.kind === 'not-running');
  assert.deepEqual(await checkReady(url, 'x'), { ok: false, kind: 'not-running', installed: [], message: (await checkReady(url, 'x')).message });
});

test('checkReady tells installed from missing', async () => {
  const srv = await fake((req, res) => res.end(JSON.stringify({ models: [{ name: 'qwen3:14b' }] })));
  assert.equal((await checkReady(srv.url, 'qwen3:14b')).ok, true);
  const miss = await checkReady(srv.url, 'gemma4:12b');
  srv.close();
  assert.deepEqual([miss.ok, miss.kind, miss.installed], [false, 'missing-model', ['qwen3:14b']]);
});

test('can be cancelled mid-reply', async () => {
  const srv = await fake((req, res) => { res.write(lines(piece('Hi'))); }); // never ends
  const stop = new AbortController();
  const run = chat({ baseUrl: srv.url, model: 'm', messages: [], signal: stop.signal, onText: () => stop.abort() });
  await assert.rejects(run, (e) => e.name === 'AbortError');
  srv.close();
});

test('gives up when Ollama goes quiet', async () => {
  const srv = await fake(() => {}); // accepts, never answers
  await assert.rejects(chat({ baseUrl: srv.url, model: 'm', messages: [], idleMs: 80 }),
    (e) => e instanceof OllamaError && /stopped answering/.test(e.message));
  srv.close();
});

test('the Ollama address is tidied, and only web addresses are accepted', () => {
  const { normalizeUrl, isLocalUrl } = require('../src/ollama');
  assert.equal(normalizeUrl('http://192.168.1.20:11434/'), 'http://192.168.1.20:11434');
  assert.equal(normalizeUrl('myserver:11434'), 'http://myserver:11434');
  assert.equal(normalizeUrl('https://ollama.example.com/api/tags?x=1'), 'https://ollama.example.com');
  for (const bad of ['', 'file:///etc/passwd', 'ftp://x', 'http://user:pw@host', 5, null, 'http://' + 'a'.repeat(300)]) {
    assert.equal(normalizeUrl(bad), null, String(bad));
  }
  assert.ok(isLocalUrl('http://localhost:11434'));
  assert.ok(isLocalUrl('127.0.0.1:11434'));
  assert.ok(!isLocalUrl('http://192.168.1.20:11434'));
});
