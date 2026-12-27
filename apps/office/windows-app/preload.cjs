// The few things the page may ask the desktop shell for.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const call = async (...a) => { try { return await ipcRenderer.invoke(...a); } catch (e) { throw new Error(String(e.message).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')); } };
contextBridge.exposeInMainWorld('openairDesktop', {
  onOpen: f => { ipcRenderer.on('open', (_, l) => f(l)); return call('ready'); }, onClosing: f => { ipcRenderer.on('closing', () => f()); }, onFull: f => { ipcRenderer.on('full', (_, on) => f(on)); },
  read: p => call('read', p), openDialog: () => call('open-dialog'), write: (p, bytes) => call('write', p, bytes), saveAs: (name, bytes) => call('save-as', name, bytes), recent: () => call('recent'), remember: (p, off) => call('remember', p, !!off), beforeFolder: () => call('before-folder'),
  /** The path of a file the person dropped here. Only a real dropped file has one. */
  dropped: async f => { const p = webUtils.getPathForFile(f); return p ? call('dropped', p) : null; },
  pdf: () => call('pdf'), print: () => call('print'), full: on => call('full', on), awake: on => call('awake', on), unsaved: on => ipcRenderer.send('unsaved', on), leave: () => ipcRenderer.send('leave'), agent: () => call('agent'),
  // the person's own AI model, through TheOpenAir Hub. The page never sees a key.
  aiInfo: () => call('ai-info'), openHub: () => call('open-hub'), aiStop: id => ipcRenderer.send('ai-stop', id),
  ai: async (id, o, piece) => { const on = (_, i, t) => { if (i === id) piece(t); }; ipcRenderer.on('ai-piece', on); try { return await call('ai', id, o); } finally { ipcRenderer.off('ai-piece', on); } }
});
