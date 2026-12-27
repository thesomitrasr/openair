// Small helpers for the page: elements, icons, messages, sheets, and what is kept on the device.
export const $ = (id) => document.getElementById(id);
const P = {
  open: 'M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z', back: 'M15 5l-7 7 7 7', undo: 'M9 14L4 9l5-5M4 9h9a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9h-9a6 6 0 0 0 0 12h3',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', sign: 'M3 17c3 0 4-11 7-11s-1 11 2 11 3-5 5-5 1 3 4 3M3 21h18', pages: 'M8 4h9a2 2 0 0 1 2 2v11M5 8h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z', more: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z', find: 'M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM16 16l5 5',
  text: 'M5 6V4h14v2M12 4v16M9 20h6', retext: 'M4 7V5h10v2M9 5v12M6 17h5M14 20l1-3 5-5 2 2-5 5z', pen: 'M3 19c4-1 3-7 7-8s2 6 6 4 2-7 5-9', marker: 'M9 14l-3 3 1 2h4l1-2M9 14l7-9 4 3-7 9z', hl: 'M4 8h16v8H4zM7 12h10', box: 'M5 6h14v12H5z', cover: 'M4 17l7-12 9 5-5 9H7z', tick: 'M5 13l5 5L20 6', cross: 'M6 6l12 12M18 6L6 18', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', redact: 'M3 9h18v6H3zM5 12h14M5 10.5h14M5 13.5h14', date: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', copy: 'M8 8h11v12H8zM5 16V4h11', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z', turn: 'M20 12a8 8 0 1 1-3-6l3 2M20 3v5h-5', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', check: 'M5 13l5 5L20 6', close: 'M6 6l12 12M18 6L6 18',
  ai: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1-1',
  save: 'M12 4v11M7 11l5 5 5-5M5 20h14', share: 'M12 15V4M8 7l4-4 4 4M6 12v8h12v-8', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', seal: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4', join: 'M4 4h7v7H4zM13 13h7v7h-7zM11 11l2 2', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 .8 3 3 3 6', number: 'M5 4h14v16H5zM10 16h4', water: 'M4 18L18 4M5 9l4-4M12 20l8-8', small: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01', leaf: 'M5 19C5 10 11 5 20 4c0 9-5 15-13 13M5 20c2-5 5-8 9-10', stop: 'M7 7h10v10H7z', hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5V4.500a1.500 1.500 0 0 1 3 0V11 6.500a1.500 1.500 0 0 1 3 0V14c0 4-2 7-6 7s-5-3-7-7c-.6-1.400 1-2.300 2-1z',
};
export function icon(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', P[n] || ''); s.append(p); return s; }
/** el('button.big', {onclick, title}, 'text', child) */
export function el(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (Array.isArray(props) || props instanceof Node || typeof props !== 'object' || props === null) { kids.unshift(props); props = {}; }
  for (const [k, v] of Object.entries(props)) if (v !== undefined && v !== null && v !== false) k.startsWith('on') || k in e && k !== 'list' && !k.startsWith('aria') ? (e[k] = v) : e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false)); if (tag === 'button' && !props.type) e.type = 'button'; return e;
}
export const btn = (label, ic, onclick, cls = '') => el('button' + (cls ? '.' + cls : ''), { onclick, 'aria-label': label, title: label }, icon(ic), el('span', label));
/** Lifts a message above any open sheet. */
const lift = (e, on) => { try { if (e.matches(':popover-open')) e.hidePopover(); if (on) e.showPopover(); } catch { /* older browser: it still shows on the page */ } };
let gone;
export function say(text, action) { const t = $('toast'); t.replaceChildren(el('span', text)); if (action) t.append(el('button', { onclick: () => { t.classList.remove('on'); action[1](); } }, action[0])); lift(t, true); t.classList.add('on'); clearTimeout(gone); gone = setTimeout(() => t.classList.remove('on'), action ? 7000 : 3800); }
export function busy(text) { $('busy').hidden = !text; $('busyText').textContent = text || ''; lift($('busy'), !!text); return new Promise((r) => setTimeout(r, text ? 30 : 0)); }
/** A sheet from the bottom. Answers with what done(value) was given, or null when closed. */
export function sheet(title, fill) {
  return new Promise((resolve) => {
    const d = el('dialog.sheet.oa-float', { 'aria-label': title }); let out = null;
    const done = (v) => { out = v ?? null; d.close(); };
    d.append(el('header', el('h2', title), el('button.round', { onclick: () => done(null), 'aria-label': 'Close' }, icon('close'))), fill(done, d));
    d.onclose = () => { d.remove(); resolve(out); }; d.onclick = (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right || e.clientY > r.bottom) done(null); } };
    document.body.append(d); d.showModal();
  });
}
export const ask = (title, text, yes, no = 'Not now') => sheet(title, (done) => el('div.body', el('p', text), el('div.row', el('button.oa-btn.quiet', { onclick: () => done(false) }, no), el('button.oa-btn', { onclick: () => done(true) }, yes))));
export const askText = (title, label, o = {}) => sheet(title, (done) => { const i = el(o.long ? 'textarea.oa-field' : 'input.oa-field', { type: o.type || 'text', value: o.value || '', id: 'askText', autocomplete: 'off' }); const f = el('form.body', { onsubmit: (e) => { e.preventDefault(); if (i.value.trim() || o.empty) done(i.value); } }, o.note && el('p', o.note), el('label', { htmlFor: 'askText' }, label), i, el('div.row', el('button.oa-btn', { type: 'submit' }, o.yes || 'OK'))); setTimeout(() => i.focus(), 50); return f; });

// Kept in this browser only. If the browser refuses, the app works without it.
const mem = {}; let dbp;
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open('openair-pdf', 1); r.onupgradeneeded = () => { for (const s of ['docs', 'me']) r.result.createObjectStore(s); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
const run = async (store, mode, f) => { const t = (await db()).transaction(store, mode), q = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); };
export const keep = {
  get: (s, k) => run(s, 'readonly', (o) => o.get(k)).catch(() => mem[s + k]),
  put: (s, k, v) => run(s, 'readwrite', (o) => o.put(v, k)).catch(() => { mem[s + k] = v; }),
  del: (s, k) => run(s, 'readwrite', (o) => o.delete(k)).catch(() => { delete mem[s + k]; }),
  all: (s) => run(s, 'readonly', (o) => o.getAll()).catch(() => Object.keys(mem).filter((k) => k.startsWith(s)).map((k) => mem[k])),
};
export const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => x.toString(36)).join('');
