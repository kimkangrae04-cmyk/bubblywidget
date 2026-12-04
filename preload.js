const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bubbly', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveTodos: (todos) => ipcRenderer.send('todos:set', todos),
  hide: () => ipcRenderer.send('win:hide'),
  togglePin: () => ipcRenderer.send('win:toggle-pin'),
  onPinChanged: (cb) => ipcRenderer.on('pin-changed', (_e, on) => cb(on)),
});
