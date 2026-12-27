const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('meet', { settings: () => ipcRenderer.invoke('settings'), save: s => ipcRenderer.invoke('save', s), link: name => ipcRenderer.invoke('link', name) });
