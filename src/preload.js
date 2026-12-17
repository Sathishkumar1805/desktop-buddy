'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBuddy', {
  onMotion: (fn) => ipcRenderer.on('buddy:motion', (_event, motion) => fn(motion)),
  onVisible: (fn) => ipcRenderer.on('buddy:visible', (_event, visible) => fn(visible)),
  onHero: (fn) => ipcRenderer.on('buddy:hero', (_event, id) => fn(id)),
  ready: () => ipcRenderer.send('buddy:ready'),
});
