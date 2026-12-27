// The few things the page may ask the desktop shell for.
const { contextBridge, ipcRenderer, webUtils } = require('electron');
let full = false; ipcRenderer.on('full', (_, on) => { full = on; });
const link = (what, q) => '/__media/' + what + '?' + new URLSearchParams(q);
const withUrl = f => ({ ...f, url: link('file', { p: f.path }) });
const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'That did not open.'); return r; };
contextBridge.exposeInMainWorld('openairDesktop', {
  pathOf: f => webUtils.getPathForFile(f), get isFull() { return full; }, fullState: () => full,
  fileFor: async p => withUrl(await ipcRenderer.invoke('describe', p)),
  sharedFile: async n => withUrl(await ipcRenderer.invoke('shared', n)),
  probe: async p => (await get(link('probe', { p }))).json(),
  subtitles: async (p, n) => (await get(link('subs', { p, n }))).text(),
  streamUrl: (p, o) => link('stream', { p, from: o.from || 0, track: o.track || 1 }),
  save: (n, b) => ipcRenderer.invoke('save', n, b), fullScreen: on => ipcRenderer.invoke('full', on),
  onOpen: f => { ipcRenderer.on('open', (_, l) => f(l)); }
});
