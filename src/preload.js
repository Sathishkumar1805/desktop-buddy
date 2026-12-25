'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBuddy', {
  onMotion: (fn) => ipcRenderer.on('buddy:motion', (_event, motion) => fn(motion)),
  onVisible: (fn) => ipcRenderer.on('buddy:visible', (_event, visible) => fn(visible)),
  onHero: (fn) => ipcRenderer.on('buddy:hero', (_event, id) => fn(id)),
  onProbe: (fn) => ipcRenderer.on('buddy:probe', (_event, point) => fn(point)),
  hit: (value) => ipcRenderer.send('buddy:hit', value),
  press: () => ipcRenderer.send('buddy:press'),
  release: () => ipcRenderer.send('buddy:release'),
  onBubble: (fn) => ipcRenderer.on('bubble:show', (_event, message) => fn(message)),
  onPaused: (fn) => ipcRenderer.on('buddy:paused', (_event, paused) => fn(paused)),
  onChatOpen: (fn) => ipcRenderer.on('chat:open', (_event, info) => fn(info)),
  sendChat: (text) => ipcRenderer.send('chat:send', text),
  setChatModel: (name) => ipcRenderer.send('chat:model', name),
  closeChat: () => ipcRenderer.send('chat:close'),
  onRecCommand: (fn) => ipcRenderer.on('rec:command', (_event, command) => fn(command)),
  recStarted: () => ipcRenderer.send('rec:started'),
  recFailed: (name) => ipcRenderer.send('rec:failed', name),
  recAudio: (wav) => ipcRenderer.send('rec:audio', wav),
  onFlip: (fn) => ipcRenderer.on('buddy:flip', () => fn()),
  onDancing: (fn) => ipcRenderer.on('buddy:dancing', (_event, on) => fn(on)),
  onPromptOpen: (fn) => ipcRenderer.on('prompt:open', (_event, info) => fn(info)),
  onPromptError: (fn) => ipcRenderer.on('prompt:error', (_event, text) => fn(text)),
  submitPrompt: (value) => ipcRenderer.send('prompt:submit', value),
  onListening: (fn) => ipcRenderer.on('buddy:listening', (_event, on) => fn(on)),
  ready: () => ipcRenderer.send('buddy:ready'),
});
