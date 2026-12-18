'use strict';
// A hidden page that listens only between "start" and "stop", then is destroyed.
let stream = null;
let context = null;
let node = null;
let chunks = [];

function release() {
  node?.disconnect();
  for (const track of stream?.getTracks() ?? []) track.stop();
  context?.close();
  stream = context = node = null;
}

async function start() {
  chunks = [];
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true } });
    context = new AudioContext({ sampleRate: 16000 }); // what whisper.cpp wants
    const source = context.createMediaStreamSource(stream);
    node = context.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = (event) => chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
    source.connect(node);
    node.connect(context.destination); // silent: the output buffer is never filled
    window.desktopBuddy.recStarted();
  } catch (error) {
    release();
    window.desktopBuddy.recFailed(error.name);
  }
}

function stop() {
  const rate = context ? context.sampleRate : 16000;
  release();
  window.desktopBuddy.recAudio(window.encodeWav(chunks, rate));
  chunks = [];
}

window.desktopBuddy.onRecCommand((command) => {
  if (command === 'start') start();
  else if (command === 'stop') stop();
  else release();
});
