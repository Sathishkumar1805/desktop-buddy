'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deskPals', {
  onMotion: (fn) => ipcRenderer.on('buddy:motion', (_event, motion) => fn(motion)),
  onVisible: (fn) => ipcRenderer.on('buddy:visible', (_event, visible) => fn(visible)),
  ready: () => ipcRenderer.send('buddy:ready'),
});
