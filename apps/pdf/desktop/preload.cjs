// The few things the page may ask the desktop shell for.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('openairDesktop', {
  onOpen: f => { ipcRenderer.on('open', (_, l) => f(l)); return ipcRenderer.invoke('ready'); }, // files opened by double-click
  read: p => ipcRenderer.invoke('read', p), saveAs: (name, bytes) => ipcRenderer.invoke('save-as', name, bytes), agent: () => ipcRenderer.invoke('agent'),
  // the person's own AI model, through TheOpenAir Hub. The page never sees a key.
  aiInfo: () => ipcRenderer.invoke('ai-info'), openHub: () => ipcRenderer.invoke('open-hub'), aiStop: id => ipcRenderer.send('ai-stop', id),
  ai: async (id, o, piece) => { const on = (_, i, t) => { if (i === id) piece(t); }; ipcRenderer.on('ai-piece', on); try { return await ipcRenderer.invoke('ai', id, o); } finally { ipcRenderer.off('ai-piece', on); } }
});
