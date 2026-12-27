// Where the books are kept. In the desktop program: one file per company in Documents. In a browser: this browser's own storage.
// Both only ever add to the end, and refuse if the books changed somewhere else in the meantime.
(function (g) {
  'use strict'; const D = g.openairDesktop && g.openairDesktop.books, Say = g.BooksKit.Say, CHANGED = 'These books were changed in another window. Close this one, or open the company again, and repeat the last step.';
  let db; const open = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('openair-accounts', 1); r.onupgradeneeded = () => { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('lines', { keyPath: ['id', 'n'] }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(new Say('This browser does not let the app keep anything. Private windows often don\'t.')); }));
  const tx = async (mode, f) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(['books', 'lines'], mode, mode === 'readwrite' ? { durability: 'strict' } : {}); let out; t.oncomplete = () => ok(out instanceof IDBRequest ? out.result : out); t.onabort = () => no(t.error && t.error.name === 'ConstraintError' ? new Say(CHANGED) : new Say('The books could not be saved: ' + (t.error && t.error.message || 'no space'))); out = f(t.objectStore('books'), t.objectStore('lines')); }); };
  const all = id => IDBKeyRange.bound([id, 0], [id, Infinity]);
  g.Store = D ? {
    desktop: true, where: 'in a file on this computer', list: () => D.list(), async read(id) { const r = await D.read(id); this.size = r.size; return r.text; }, create: (name, text) => D.create(name, text),
    async add(id, line) { // one change, or all the changes of a sheet, in one go
      const r = await D.add(id, line, this.size); if (r.changed) throw new Say(CHANGED); this.size = r.size; }, folder: () => D.folder()
  } : {
    desktop: false, where: 'in this browser', list: async () => (await tx('readonly', b => b.getAll())).sort((a, b) => b.changed - a.changed),
    async read(id) { return (await tx('readonly', (_, l) => l.getAll(all(id)))).map(x => x.line).join(''); },
    async create(name, text) { const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), l = text.split('\n').filter(Boolean); if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); await tx('readwrite', (b, s) => { b.add({ id, name, changed: Date.now() }); l.forEach((x, i) => s.add({ id, n: i + 1, line: x + '\n' })); return id; }); return id; },
    add: (id, _, evs) => tx('readwrite', (b, l) => { const r = l.count(all(id)); r.onsuccess = () => { if (r.result !== evs[0].n - 1) { l.add({ id, n: 1, line: '' }); return; } for (const ev of evs) l.add({ id, n: ev.n, line: JSON.stringify(ev) + '\n' }); }; const q = b.get(id), c = evs.filter(ev => ev.op === 'company.set').pop(); q.onsuccess = () => b.put({ ...q.result, changed: Date.now(), name: c ? c.data.name : q.result.name }); })
  };
})(window);
