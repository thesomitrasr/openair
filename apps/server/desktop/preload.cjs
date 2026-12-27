const { contextBridge, ipcRenderer } = require('electron');
if (location.protocol === 'file:') contextBridge.exposeInMainWorld('server', { on: f => ipcRenderer.on('say', (_, m) => f(m)), again: () => ipcRenderer.send('again'), docker: () => ipcRenderer.send('docker') });
