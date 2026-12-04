const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bubbly', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveTodos: (todos) => ipcRenderer.send('todos:set', todos),
  addTodo: (text) => ipcRenderer.send('todos:add', text),
  hide: () => ipcRenderer.send('win:hide'),
  expand: () => ipcRenderer.send('mini:expand'),
  togglePin: () => ipcRenderer.send('win:toggle-pin'),
  onPinChanged: (cb) => ipcRenderer.on('pin-changed', (_e, on) => cb(on)),
  onTodoAdded: (cb) => ipcRenderer.on('todo-added', (_e, todo) => cb(todo)),
  onTodos: (cb) => ipcRenderer.on('todos', (_e, todos) => cb(todos)),
  onFocusInput: (cb) => ipcRenderer.on('focus-input', cb),

  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (key, value) => ipcRenderer.send('settings:set', key, value),
  runUpdate: () => ipcRenderer.invoke('update:run'),
  onUpdateProgress: (cb) => ipcRenderer.on('update-progress', (_e, p) => cb(p)),
  onUpdateAvailable: (cb) => ipcRenderer.on('update-available', (_e, v) => cb(v)),
  openData: () => ipcRenderer.send('app:open-data'),
  quit: () => ipcRenderer.send('app:quit'),
});
