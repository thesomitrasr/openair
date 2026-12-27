const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('browser', { call: (name, ...args) => ipcRenderer.invoke('ui', name, args), on: run => ipcRenderer.on('state', (_e, name, data) => run(name, data)) });
