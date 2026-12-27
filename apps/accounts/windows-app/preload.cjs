// The few things the page may ask the desktop shell for.
const { contextBridge, ipcRenderer } = require('electron');
const say = p => p.catch(e => { throw new Error(String(e.message).replace(/^Error invoking remote method '[^']*': (\w*Error: )?/, '')); }), ask = (n, ...a) => say(ipcRenderer.invoke(n, ...a));
contextBridge.exposeInMainWorld('openairDesktop', {
  books: { list: () => ask('books-list'), read: id => ask('books-read', id), create: (n, t) => ask('books-create', n, t), add: (id, l, s) => ask('books-add', id, l, s), folder: () => ask('books-folder') },
  save: (n, b) => ask('save', n, b), pdf: (n, wide) => ask('pdf', n, wide), readFile: f => ask('read-file', f), ai: { info: () => ask('ai-info'), run: (s, p) => ask('ai-run', s, p) }, onOpen: f => { ipcRenderer.on('open', (_, l) => f(l)); }
});
