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
  ready: () => ipcRenderer.send('buddy:ready'),
});
