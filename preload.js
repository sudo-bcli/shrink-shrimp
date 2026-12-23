const { contextBridge, ipcRenderer, webUtils } = require('electron');

// Only the picker and actual dropped File objects can supply paths.
contextBridge.exposeInMainWorld('shrimp', {
  platform: process.platform,
  snapshot: () => ipcRenderer.invoke('snapshot'),
  detect: () => ipcRenderer.invoke('detect'),
  openGhostscriptDownload: () => ipcRenderer.invoke('ghostscript-download'),
  pick: () => ipcRenderer.invoke('pick'),
  drop: files => ipcRenderer.invoke('drop', files.map(file => webUtils.getPathForFile(file))),
  remove: id => ipcRenderer.invoke('remove', id),
  clear: () => ipcRenderer.invoke('clear'),
  start: preset => ipcRenderer.invoke('start', preset),
  stop: () => ipcRenderer.invoke('stop'),
  reveal: id => ipcRenderer.invoke('reveal', id),
  subscribe: fn => { ipcRenderer.on('changed', (_event, data) => fn(data)); }
});
