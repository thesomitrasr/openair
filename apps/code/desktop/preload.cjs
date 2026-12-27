// The one thing the editor's page may ask of the window: show the computer's own folder picker.
const { contextBridge, ipcRenderer } = require('electron');
if (window.top === window && location.hostname === '127.0.0.1') contextBridge.exposeInMainWorld('openairWindow', { pickFolder: () => ipcRenderer.invoke('pick-folder') });
