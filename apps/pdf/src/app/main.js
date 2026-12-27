import { APP, BY, FAMILY, VERSION } from '../name.js';
import { smooth, MARKS, LINE, BASE } from '../core/geometry.js';
import { makeIdentity, checkSeals } from '../core/seal.js';
import { sample } from '../core/sample.js';
import * as D from './doc.js';
import * as eng from './engine.js';
import { $, el, btn, icon, say, busy, sheet, ask, askText, keep, uid } from './lib.js';
import { connect } from './assistant.js';
import { askAI } from './ai.js';

const PC = window.openairDesktop; // set when the page runs as the installed app
const S = D.S; let zoom = 1, tab = 'read', tool = null, picked = null, typing = null, tick = 0, saver = null; // saver: the claude.ai download, when the page runs there
const today = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const oops = (e) => { busy(); say(e?.message || 'That did not work.'); console.warn(e); };
const doing = (text, f) => async (...a) => { try { await busy(text); return await f(...a); } catch (e) { oops(e); } finally { busy(); } };
export const pageEl = (id) => $('pages').querySelector(`[data-id="${id}"]`);
const INKS = [['Black', '#101814'], ['Green', '#019961'], ['White', '#ffffff']];

/* ---------- start screen ---------- */
function choose(accept, many) { return new Promise((ok) => { const i = $('pick'); i.accept = accept; i.multiple = !!many; i.value = ''; i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); i.click(); }); }
const PDFS = 'application/pdf,.pdf', PICS = 'image/*', BOTH = PDFS + ',' + PICS;
export const openFile = async (file) => {
  const b = new Uint8Array(await file.arrayBuffer());
  try { return await openBytes(b, file); } finally { busy(); }
};
const openBytes = async (b, file) => {
  if (!D.isPdf(b)) { if (/^image\//.test(file.type)) return D.fromPictures([file]); throw new Error('That is not a PDF or a picture.'); }
  let pw; for (;;) { try { await busy('Opening…'); await D.open(b, file.name, pw); return; } catch (e) { if (e.code !== eng.NeedPassword) throw e; busy(); pw = await askText('This file has a password', pw === undefined ? 'Password' : 'That password did not work. Try again', { type: 'password', yes: 'Open' }); if (pw === null) return; } }
};
const pickAndOpen = async () => { const [f] = await choose(BOTH); if (!f) return; try { await openFile(f); } catch (e) { oops(e); } finally { busy(); } return !!S.doc; };
const trySample = doing('Opening…', async () => D.open(await sample(), 'Garden studio agreement (sample).pdf'));
function home() {
  const t = (name, ic, f) => el('button.tile.oa-glass', { onclick: f }, icon(ic), name);
  $('tiles').replaceChildren(
    t('Sign a PDF', 'sign', async () => { if (await pickAndOpen()) go('sign'); }),
    t('Ask people to sign', 'people', async () => { if (await pickAndOpen()) askPeople(); }),
    t('Join files', 'join', async () => { const f = await choose(BOTH, true); if (!f.length) return; await doing('Joining…', async () => { const [a, ...rest] = f; await openFile(a); if (rest.length) await D.addFiles(rest); go('pages'); })(); }),
    t('Pictures to PDF', 'image', async () => { const f = await choose(PICS, true); if (f.length) await doing('Making the PDF…', () => D.fromPictures(f))(); }),
    t('Check a seal', 'seal', async () => { const [f] = await choose(PDFS); if (f) await doing('Checking…', async () => showSeals(await checkSeals(new Uint8Array(await f.arrayBuffer())), f.name))(); }),
    t('Try a sample', 'leaf', trySample));
  recents();
}
async function recents() {
  const all = (await keep.all('docs')).sort((a, b) => b.at - a.at); $('recent').hidden = !all.length;
  $('recentList').replaceChildren(...all.map((o) => el('div.doc.oa-glass', el('button', { onclick: doing('Opening…', () => D.reopen(o)) }, el('b', o.name), el('small', `${o.count} ${o.count === 1 ? 'page' : 'pages'}, ${new Date(o.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`)), el('button.round', { 'aria-label': 'Forget ' + o.name, title: 'Forget', onclick: async () => { await keep.del('docs', o.id); recents(); } }, icon('close')))));
}
$('openBtn').onclick = pickAndOpen;
for (const [ev, on] of [['dragover', true], ['dragleave', false], ['drop', false]]) addEventListener(ev, (e) => { e.preventDefault(); $('drop').classList.toggle('over', on); });
addEventListener('drop', async (e) => { const f = [...(e.dataTransfer?.files || [])]; if (!f.length) return; await doing('Opening…', async () => { if (S.doc && !S.doc.readOnly) { const n = await D.addFiles(f); say(`Added ${n} ${n === 1 ? 'page' : 'pages'} at the end`); } else await openFile(f[0]); })(); });

/* ---------- drawing the pages ---------- */
const seen = new IntersectionObserver((es) => { for (const e of es) { e.target.near = e.isIntersecting; if (e.isIntersecting) paint(e.target); } }, { root: $('scroll'), rootMargin: '700px 0px' });
const firstUse = (p) => p.src === S.doc.base && S.doc.pages.find((q) => q.src === p.src && q.index === p.index) === p;
async function paint(sec) {
  const p = D.page(sec.dataset.id); if (!p) return; const want = `${zoom.toFixed(3)}/${p.rot}`; if (sec.want === want) return; sec.want = want;
  if (p.src === null) return;
  const forms = firstUse(p) && !S.doc.readOnly, scale = Math.min(zoom * Math.min(devicePixelRatio || 1, 2.5), 4200 / Math.max(p.w, p.h));
  try {
    const c = await eng.draw(S.shown[p.src], p.index, scale, p.rot, forms); if (sec.want !== want) return;
    sec.querySelector('canvas')?.remove(); c.setAttribute('aria-label', sec.getAttribute('aria-label')); sec.prepend(c); sec.dataset.ready = '1';
    if (forms) { sec.w = await eng.widgets(S.shown[p.src], p.index, p.rot); layer(p); }
  } catch (e) { sec.want = ''; console.warn(e); }
}
function lay() { // the list of pages
  const d = S.doc, old = new Map([...$('pages').children].map((s) => [s.dataset.id, s]));
  $('pages').replaceChildren(...d.pages.map((p, i) => { let s = old.get(p.id); if (!s) { s = el('section.page', { 'data-id': p.id }, el('div.layer')); seen.observe(s); wire(s); } s.setAttribute('aria-label', `Page ${i + 1}`); s.style.setProperty('--w', p.w); s.style.setProperty('--h', p.h); s.style.setProperty('--z', zoom); return s; }));
  d.pages.forEach(layer); for (const s of $('pages').children) if (s.near) paint(s);
}
const svgPath = (pts, w, h) => smooth(pts).map(([k, ...n]) => k + n.map((v, i) => (v * (i % 2 ? h : w)).toFixed(2)).join(' ')).join('');
export function svgOf(w, h, paths) { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); for (const a of paths) { const p = document.createElementNS(ns, 'path'); for (const [k, v] of Object.entries({ fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...a })) p.setAttribute(k, v); s.append(p); } return s; }
const urls = new WeakMap(); const urlOf = (a) => { if (!urls.has(a)) urls.set(a, URL.createObjectURL(new Blob([a.bytes], { type: a.mime }))); return urls.get(a); };
const NAMES = { text: 'Text', ink: 'Drawing', image: 'Picture', tick: 'Tick', cross: 'Cross', box: 'Box', hl: 'Highlight', cover: 'White cover', redact: 'Blacked out' };
function show(p, it) {
  const z = zoom, d = el('div.it', { 'data-id': it.id, 'aria-label': it.type === 'text' ? 'Text: ' + it.text : it.sign ? 'Signature' : NAMES[it.type], role: 'button' }), st = d.style;
  Object.assign(st, { left: (it.cx - it.w / 2) * z + 'px', top: (it.cy - it.h / 2) * z + 'px', width: it.w * z + 'px', height: it.h * z + 'px', transform: it.angle ? `rotate(${it.angle}deg)` : '', opacity: it.opacity ?? '' });
  if (it.type === 'text') { if (it.bg) d.append(el('div.paper', { style: `background:${it.bg};top:${it.size * 0.02 * z}px;height:${it.size * 1.18 * z}px` })); const w = el('div.words', it.text); Object.assign(w.style, { fontFamily: eng.CSS[it.font] || eng.CSS.sans, fontSize: it.size * z + 'px', fontWeight: it.bold ? 700 : 400, color: it.color }); d.append(w); }
  else if (it.type === 'image') d.append(el('img', { src: urlOf(S.doc.assets[it.asset]), alt: it.sign ? 'Signature' : 'Picture', draggable: false }));
  else if (it.type === 'ink') { d.append(svgOf(it.w, it.h, it.paths.map((q) => ({ d: svgPath(q, it.w, it.h), stroke: it.color, 'stroke-width': it.width })))); if (it.marker) st.mixBlendMode = 'multiply'; }
  else if (MARKS[it.type]) d.append(svgOf(it.w, it.h, MARKS[it.type].map((q) => ({ d: q.map(([x, y], i) => (i ? 'L' : 'M') + x * it.w + ' ' + y * it.h).join(''), stroke: it.color, 'stroke-width': Math.max(1, it.h * 0.12) }))));
  else if (it.type === 'box') st.border = `${(it.width || 1.5) * z}px solid ${it.color}`;
  else { st.background = it.type === 'redact' ? '#000' : it.type === 'cover' ? it.color || '#fff' : it.color; if (it.type === 'hl') { st.opacity = 0.4; st.mixBlendMode = 'multiply'; } }
  if (picked === it.id) { d.classList.add('sel'); d.append(el('div.grip', { 'aria-hidden': 'true' })); }
  return d;
}
function layer(p) {
  if (typeof p === 'string') p = D.page(p); const s = p && pageEl(p.id); if (!s) return; const L = s.querySelector('.layer'), z = zoom;
  if (typing?.page === p.id) return; // don't redraw under the keyboard
  const kids = p.items.map((it) => show(p, it));
  if (s.w) kids.unshift(...s.w.map((a) => widget(a, z)).filter(Boolean));
  if (tool === 'retext' && s.lines) kids.push(el('div.lines', s.lines.map((l) => el('button.ln', { 'aria-label': 'Change: ' + l.text, 'data-line': s.lines.indexOf(l), style: `left:${l.x * z - 2}px;top:${l.y * z}px;width:${l.w * z + 4}px;height:${l.h * z}px` }))));
  for (const h of hits.list) if (h.page === p.id) kids.push(el('div.hit' + (hits.list[hits.at] === h ? '.now' : ''), { style: `left:${h.x * z}px;top:${h.y * z}px;width:${h.w * z}px;height:${h.h * z}px` }));
  for (const f of S.doc.request?.fields || []) if (f.page === p.id && !f.done) kids.push(askBox(f, z));
  L.replaceChildren(...kids);
}
function widget(a, z) {
  const v = S.doc.form[a.fieldName] ?? a.fieldValue, base = { 'aria-label': a.alternativeText || a.fieldName, style: `left:${a.x * z}px;top:${a.y * z}px;width:${a.w * z}px;height:${a.h * z}px;font-size:${Math.max(7, Math.min(a.multiLine ? 12 : a.h * 0.68, 14)) * z}px`, disabled: a.readOnly, id: 'f-' + a.id };
  const set = (x) => { if (x !== (S.doc.form[a.fieldName] ?? a.fieldValue)) D.answer(a.fieldName, x); };
  if (a.checkBox) return el('input.fld', { ...base, type: 'checkbox', checked: v === true || (typeof v === 'string' && v !== 'Off' && v !== '' && (v === a.exportValue || v === 'true')), onchange: (e) => set(e.target.checked) });
  if (a.radioButton) return el('input.fld', { ...base, type: 'radio', name: a.fieldName, checked: v === a.buttonValue, onchange: () => set(a.buttonValue) });
  if (a.fieldType === 'Ch') return el('select.fld', { ...base, onchange: (e) => set(e.target.value) }, a.options.some((o) => !o.exportValue) ? null : el('option', { value: '' }, ''), a.options.map((o) => el('option', { value: o.exportValue, selected: [].concat(v).includes(o.exportValue) }, o.displayValue)));
  if (a.fieldType === 'Tx') return el(a.multiLine ? 'textarea.fld' : 'input.fld', { ...base, value: v || '', ...(a.maxLen ? { maxLength: a.maxLen } : {}), onchange: (e) => set(e.target.value) });
}

/* ---------- touching a page ---------- */
function wire(sec) {
  const L = sec.querySelector('.layer'), at = (e) => { const r = sec.getBoundingClientRect(); return [(e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom]; };
  L.onpointerdown = (e) => {
    if (e.button || S.doc.readOnly || e.target.closest('.fld,.ask')) return; const p = D.page(sec.dataset.id), [x, y] = at(e);
    if (typing) { if (e.target.closest('[contenteditable]')) return; typing.end(); if (!tool) return; }
    const hold = (move, up) => { const id = e.pointerId; try { L.setPointerCapture(id); } catch { /* a scripted tap */ } L.onpointermove = (m) => m.pointerId === id && move(...at(m), m); L.onpointerup = L.onpointercancel = (m) => { if (m.pointerId !== id) return; L.onpointermove = L.onpointerup = L.onpointercancel = null; up(...at(m), m.type === 'pointercancel'); }; };
    if (tool === 'pen' || tool === 'marker') {
      e.preventDefault(); const pts = [[x, y]], w = tool === 'pen' ? pen.width : 12, svg = svgOf(p.w, p.h, [{ d: '', stroke: pen[tool], 'stroke-width': w, opacity: tool === 'pen' ? 1 : 0.4 }]); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; L.append(svg);
      const line = () => svg.firstChild.setAttribute('d', svgPath(pts, 1, 1)); line();
      return hold((a, b) => { const q = pts[pts.length - 1]; if (Math.hypot(a - q[0], b - q[1]) > 1.2) { pts.push([a, b]); line(); } }, () => D.add(p.id, inkItem([pts], w, pen[tool], tool === 'marker' ? { marker: true, opacity: 0.4 } : {})));
    }
    if (['hl', 'box', 'cover', 'redact'].includes(tool)) {
      e.preventDefault(); const g = el('div.ghost'); L.append(g); const box = (a, b) => [Math.min(x, a), Math.min(y, b), Math.abs(a - x), Math.abs(b - y)];
      return hold((a, b) => { const [l, t, w, h] = box(a, b); g.style.cssText = `left:${l * zoom}px;top:${t * zoom}px;width:${w * zoom}px;height:${h * zoom}px`; }, async (a, b) => {
        let [l, t, w, h] = box(a, b); const kind = tool; g.remove();
        if (w < 5 && h < 5) { const q = (await D.linesOf(p)).find((n) => x >= n.x && x <= n.x + n.w && y >= n.y && y <= n.y + n.h); if (q) [l, t, w, h] = [q.x - 1, q.y, q.w + 2, q.h]; else if (kind === 'box') [l, t, w, h] = [x - 50, y - 20, 100, 40]; else return say('Drag over the part you mean, or tap a line of text'); }
        D.add(p.id, { type: kind, cx: l + w / 2, cy: t + h / 2, w: Math.max(w, 3), h: Math.max(h, 3), color: kind === 'hl' ? '#019961' : kind === 'cover' ? '#ffffff' : '#101814' });
      });
    }
    if (tool === 'retext') { const n = e.target.dataset.line; if (n === undefined) return; e.preventDefault(); const l = sec.lines[n]; setTool(null); const it = D.add(p.id, D.overLine(l, l.text, look(sec, l))); return edit(p, it, true); }
    if (tool === 'text' || tool === 'date') { e.preventDefault(); const kind = tool; setTool(null); const it = D.add(p.id, D.textItem(kind === 'date' ? today() : '', x, y - 8, { size: 13 })); if (kind === 'date') return select(p, it.id); return edit(p, it, true); }
    if (tool === 'tick' || tool === 'cross') { e.preventDefault(); return void D.add(p.id, { type: tool, cx: x, cy: y, w: 16, h: 16 }); }
    if (tool?.field) { e.preventDefault(); return placeField(p, x, y); }
    const box = e.target.closest('.it'), it = box && p.items.find((i) => i.id === box.dataset.id);
    if (!it) { if (picked) select(null); return; }
    if (picked !== it.id) { const sx = e.clientX, sy = e.clientY; L.onpointerup = (u) => { L.onpointerup = null; if (Math.hypot(u.clientX - sx, u.clientY - sy) < 8) select(p, it.id); }; return; }
    e.preventDefault(); const o = { ...it }, grip = e.target.closest('.grip'), a0 = ((it.angle || 0) * Math.PI) / 180; let moved = false;
    hold((a, b) => {
      if (!moved) { if (Math.hypot(a - x, b - y) * zoom < 4) return; D.mark(); moved = true; }
      if (!grip) Object.assign(it, { cx: Math.max(0, Math.min(p.w, o.cx + a - x)), cy: Math.max(0, Math.min(p.h, o.cy + b - y)) });
      else {
        const dx = (a - x) * Math.cos(a0) + (b - y) * Math.sin(a0), dy = -(a - x) * Math.sin(a0) + (b - y) * Math.cos(a0), free = ['box', 'hl', 'cover', 'redact'].includes(it.type), k = Math.max(0.15, 1 + (dx / o.w + dy / o.h) / 2);
        it.w = Math.max(6, free ? o.w + dx : o.w * k); it.h = Math.max(6, free ? o.h + dy : o.h * k); if (it.type === 'text') { it.size = Math.max(4, o.size * k); if (o.minW) it.minW = o.minW * k; } if (it.type === 'ink') it.width = o.width * k;
        const ex = (it.w - o.w) / 2, ey = (it.h - o.h) / 2; it.cx = o.cx + ex * Math.cos(a0) - ey * Math.sin(a0); it.cy = o.cy + ex * Math.sin(a0) + ey * Math.cos(a0);
      }
      layer(p);
    }, () => { if (moved) D.changed('items', p.id); else if (it.type === 'text' && !grip) edit(p, it); });
  };
}
const pen = { pen: '#101814', marker: '#019961', width: 2 };
function inkItem(paths, width, color, more = {}) { const all = paths.flat(), xs = all.map((q) => q[0]), ys = all.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x || 0.5, h = Math.max(...ys) - y || 0.5; return { type: 'ink', paths: paths.map((q) => q.map(([a, b]) => [+((a - x) / w).toFixed(4), +((b - y) / h).toFixed(4)])), w, h, cx: x + w / 2, cy: y + h / 2, width, color, ...more }; }
/** The paper and ink colors around a line, read from the page. */
export function look(sec, l) {
  const c = sec.querySelector('canvas'); if (!c) return {}; const k = c.width / D.page(sec.dataset.id).w, x = c.getContext('2d'), X = Math.max(0, Math.round((l.x - 2) * k)), Y = Math.max(0, Math.round(l.y * k)), d = x.getImageData(X, Y, Math.max(1, Math.round((l.w + 4) * k)), Math.max(1, Math.round(l.h * k))).data;
  const count = new Map(); for (let i = 0; i < d.length; i += 4) { const q = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; count.set(q, (count.get(q) || 0) + 1); }
  const bg = [...count].sort((a, b) => b[1] - a[1])[0][0], far = (q) => Math.abs((q >> 16) - (bg >> 16)) + Math.abs(((q >> 8) & 255) - ((bg >> 8) & 255)) + Math.abs((q & 255) - (bg & 255)), ink = [...count.keys()].reduce((a, b) => (far(b) > far(a) ? b : a), bg), H = (n) => '#' + n.toString(16).padStart(6, '0'); return { bg: H(bg), ink: H(ink) };
}
function select(p, id) { const was = picked; picked = p ? id : null; for (const q of S.doc.pages) if (q === p || q.items.some((i) => i.id === was)) layer(q); tray(); }
function edit(p, it, fresh) {
  if (!fresh) D.mark(); picked = it.id; typing = null; layer(p); const box = pageEl(p.id).querySelector(`[data-id="${it.id}"]`), w = box.querySelector('.words'); w.contentEditable = 'plaintext-only'; if (w.contentEditable !== 'plaintext-only') w.contentEditable = 'true';
  box.querySelector('.grip')?.remove();
  typing = { page: p.id, end() { if (!typing) return; typing = null; w.onblur = null; it.text = it.text.replace(/\s+$/, ''); if (!it.text && !it.bg) { p.items = p.items.filter((i) => i !== it); picked = null; } else D.fit(it); D.changed('items', p.id); tray(); } };
  w.oninput = () => { it.text = w.innerText.replace(/\r/g, '').replace(/\n$/, ''); D.fit(it); Object.assign(box.style, { left: (it.cx - it.w / 2) * zoom + 'px', top: (it.cy - it.h / 2) * zoom + 'px', width: it.w * zoom + 'px', height: it.h * zoom + 'px' }); };
  w.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') w.blur(); }; w.onblur = () => typing?.end();
  w.focus({ preventScroll: true }); const r = document.createRange(); r.selectNodeContents(w); if (!it.bg) r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); setTimeout(() => box.scrollIntoView({ block: 'nearest' }), 250); tray();
}

/* ---------- bars ---------- */
const TABS = [['read', 'Find', 'find'], ['edit', 'Edit', 'edit'], ['sign', 'Sign', 'sign'], ['pages', 'Pages', 'pages'], ['more', 'More', 'more']];
export function go(t) { if (typing) typing.end(); if (S.doc.readOnly && t !== 'read') return say('The maker of this file has locked it against changes. You can read it here.'); if (t === 'more') return more(); $('toast').classList.remove('on'); tab = t; if (picked) select(null); if (t !== 'read') clearHits(); setTool(null); $('pages').hidden = t === 'pages'; $('sorter').hidden = t !== 'pages'; if (t === 'pages') sorter(); else for (const s of $('pages').children) if (s.near) paint(s); bars(); }
async function setTool(t) { tool = t; $('pages').classList.toggle('drawing', !!t); if (t && picked) picked = null; if (t === 'retext') { for (const p of S.doc.pages) { const s = pageEl(p.id); s.lines = await D.linesOf(p); } } S.doc?.pages.forEach(layer); tray(); }
const sizeNow = () => { if (tab === 'pages') return `${S.doc.pages.length} ${S.doc.pages.length === 1 ? 'page' : 'pages'}`; const i = Math.max(0, current()); return `Page ${i + 1} of ${S.doc.pages.length}`; };
export function current() { const r = $('scroll').getBoundingClientRect(), mid = r.top + r.height * 0.42; let best = 0, d = 1e9; [...$('pages').children].forEach((s, i) => { const q = s.getBoundingClientRect(), k = q.top <= mid && q.bottom >= mid ? 0 : Math.min(Math.abs(q.top - mid), Math.abs(q.bottom - mid)); if (k < d) { d = k; best = i; } }); return best; }
function bars() {
  if (!S.doc) return; const r = (l, ic, f, dis) => el('button.round', { 'aria-label': l, title: l, onclick: f, disabled: dis }, icon(ic));
  $('bar').replaceChildren(...[r('Back to the start', 'back', () => { if (typing) typing.end(); D.close(); }), el('button.name', { onclick: rename, 'aria-label': 'Name: ' + S.doc.name }, el('b', S.doc.name.replace(/\.pdf$/i, '')), el('small', { id: 'where' }, sizeNow())),
    r('Undo', 'undo', () => { if (typing) typing.end(); picked = null; if (!D.undo()) say('Nothing to undo'); }, !S.past.length), r('Redo', 'redo', () => D.redo(), !S.next.length), S.doc.readOnly ? null : el('button.oa-btn', { onclick: () => { if (typing) typing.end(); save(); } }, 'Save')].filter(Boolean));
  $('tabs').replaceChildren(...TABS.map(([k, n, ic]) => el('button' + (tab === k ? '.on' : ''), { onclick: () => go(k), 'aria-pressed': String(tab === k) }, icon(ic), n))); tray(); notes();
}
const tl = (n, ic, f, on, dis) => el('button.tool' + (on ? '.on' : ''), { onclick: f, 'aria-pressed': on === undefined ? null : String(!!on), disabled: dis }, icon(ic), el('span', n));
const dots = (now, set) => [...INKS.map(([n, c]) => el('button.dot' + (now === c ? '.on' : ''), { style: `--c:${c}`, 'aria-label': n, title: n, onclick: () => set(c) })), el('label.dot.any' + (INKS.some((i) => i[1] === now) ? '' : '.on'), { title: 'Any color' }, el('input', { type: 'color', value: now, 'aria-label': 'Any color', onchange: (e) => set(e.target.value) }))];
function tray() {
  const T = $('tray'); if (!S.doc) return; const p = picked && S.doc.pages.find((q) => q.items.some((i) => i.id === picked)), it = p?.items.find((i) => i.id === picked), use = (k) => () => setTool(tool === k ? null : k);
  if (it) {
    const ch = (f) => () => { if (typing) typing.end(); D.mark(); f(it); if (it.type === 'text') D.fit(it); D.changed('items', p.id); tray(); };
    const grow = (k) => ch((i) => { if (i.type === 'text') { i.size = Math.max(4, Math.round(i.size * k * 2) / 2); if (i.minW && k < 1) i.minW *= 1; } else { i.w *= k; i.h *= k; if (i.width) i.width *= k; } });
    return T.replaceChildren(it.type === 'text' ? tl('Type', 'edit', () => edit(p, it)) : '', tl('Smaller', 'minus', grow(1 / 1.12)), tl('Bigger', 'plus', grow(1.12)), it.type === 'text' ? tl('Bold', 'bold', ch((i) => { i.bold = !i.bold; }), it.bold) : '', it.type === 'text' ? tl({ sans: 'Plain', serif: 'Book', mono: 'Typewriter' }[it.font] || 'Plain', 'text', ch((i) => { i.font = { sans: 'serif', serif: 'mono', mono: 'sans' }[i.font] || 'serif'; })) : '',
      ...(it.type === 'image' || it.type === 'redact' ? [] : dots(it.color, (c) => ch((i) => { i.color = c; })())), tl('Copy', 'copy', () => { const n = D.add(p.id, { ...structuredClone(it), id: undefined, cx: it.cx + 12, cy: it.cy + 12 }); select(p, n.id); }), tl('Remove', 'del', () => { D.mark(); p.items = p.items.filter((i) => i !== it); picked = null; D.changed('items', p.id); tray(); }));
  }
  if (tool?.field) return T.replaceChildren(...peopleTray());
  const signing = S.doc.request && me;
  if (signing && tab === 'sign') { const left = mine(); return T.replaceChildren(el('p', left.length ? `${left.length} left for ${me.name}` : `All done for ${me.name}`), el('button.oa-btn', { onclick: () => (left.length ? nextField() : save()) }, left.length ? 'Next' : 'Save')); }
  if (tab === 'edit') {
    const tip = { pen: null, retext: 'Tap the line you want to change', text: 'Tap where the text should go', date: 'Tap where the date should go', hl: 'Tap a line, or drag over a part', cover: 'Tap a line, or drag over a part', redact: 'Tap a line, or drag. It is really gone when you save', box: 'Drag a box', tick: 'Tap where it should go', cross: 'Tap where it should go' }[tool];
    if (tool) return T.replaceChildren(tl('Done', 'check', () => setTool(null)), ...(tool === 'pen' ? [...dots(pen.pen, (c) => { pen.pen = c; tray(); }), tl('Thin', 'pen', () => { pen.width = 1.2; tray(); }, pen.width === 1.2), tl('Medium', 'pen', () => { pen.width = 2; tray(); }, pen.width === 2), tl('Thick', 'pen', () => { pen.width = 4; tray(); }, pen.width === 4)] : [el('p', tip || 'Draw on the page')]));
    return T.replaceChildren(...[['Text', 'text', 'text'], ['Change words', 'retext', 'retext'], ['Highlight', 'hl', 'hl'], ['Pen', 'pen', 'pen'], ['Marker', 'marker', 'marker'], ['Tick', 'tick', 'tick'], ['Cross', 'cross', 'cross'], ['Date', 'date', 'date'], ['Box', 'box', 'box'], ['White out', 'cover', 'cover'], ['Black out', 'redact', 'redact']].map(([n, ic, k]) => tl(n, ic, use(k), false)), tl('Picture', 'image', async () => { const [f] = await choose(PICS); if (f) try { const a = await eng.picture(f, 1800), id = uid(), q = S.doc.pages[current()], k = Math.min(1, (q.w * 0.5) / a.w, (q.h * 0.4) / a.h); S.doc.assets[id] = { mime: a.mime, bytes: a.bytes }; place(q, { type: 'image', asset: id, w: a.w * k, h: a.h * k }); } catch (e) { oops(e); } }));
  }
  if (tab === 'sign') return T.replaceChildren(tl('Signature', 'sign', () => signHere()), tl('Initials', 'pen', () => signHere('initials')), tl('Name', 'text', async () => { const n = await myName(); if (n) place(S.doc.pages[current()], D.textItem(n, 0, 0, { size: 14 })); }), tl('Date', 'date', () => place(S.doc.pages[current()], D.textItem(today(), 0, 0, { size: 13 }))), tl('Ask others', 'people', () => askPeople()));
  if (tab === 'pages') { const n = chosen.size, any = !n; return T.replaceChildren(tl('Add file', 'plus', async () => { const f = await choose(BOTH, true); if (f.length) await doing('Adding…', () => D.addFiles(f, after()))(); }), tl('Blank', 'pages', () => D.blankPage(after())), tl('Turn', 'turn', () => D.turnPages([...chosen]), undefined, any), tl('Earlier', 'left', () => shift(-1), undefined, any), tl('Later', 'right', () => shift(1), undefined, any), tl('Copy', 'copy', () => D.copyPages([...chosen]), undefined, any), tl('Save these', 'save', () => save([...chosen]), undefined, any), tl('Delete', 'del', () => { const k = chosen.size; try { D.deletePages([...chosen]); chosen.clear(); sorter(); tray(); say(`Deleted ${k} ${k === 1 ? 'page' : 'pages'}`, ['Undo', D.undo]); } catch (e) { oops(e); } }, undefined, any)); }
  const i = el('input.oa-field', { type: 'search', placeholder: 'Find words', value: hits.q, 'aria-label': 'Find words', id: 'find', enterKeyHint: 'search', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (i.value === hits.q && hits.list.length) hop(1); else search(i.value); } } });
  T.replaceChildren(i, ...(hits.list.length ? [el('p', { style: 'flex:none' }, `${hits.at + 1} of ${hits.list.length}`), tl('Next', 'right', () => hop(1))] : [el('button.round', { 'aria-label': 'Find', onclick: () => search(i.value) }, icon('find'))]), el('button.round', { 'aria-label': 'Zoom out', onclick: () => setZoom(zoom / 1.25) }, icon('minus')), el('button.round', { 'aria-label': 'Zoom in', onclick: () => setZoom(zoom * 1.25) }, icon('plus')));
}
/** Puts something in the middle of the page in view and picks it up. */
export function place(p, it) { const s = pageEl(p.id).getBoundingClientRect(), r = $('scroll').getBoundingClientRect(), y = ((Math.max(s.top, r.top + 70) + Math.min(s.bottom, r.bottom - 170)) / 2 - s.top) / zoom; const n = D.add(p.id, { ...it, cx: p.w / 2, cy: Math.max(20, Math.min(p.h - 20, y)) }); select(p, n.id); return n; }
async function rename() { if (S.doc.readOnly) return; const n = await askText('Name of the file', 'Name', { value: S.doc.name.replace(/\.pdf$/i, ''), yes: 'Rename' }); if (n) { S.doc.name = n.trim().replace(/[\\/:*?"<>|]/g, ' ') + '.pdf'; D.changed('name'); bars(); } }

function notes() {
  const d = S.doc, out = [], line = (ic, t, ...b) => el('div.oa-float', icon(ic), el('p', t), ...b), x = (k) => el('button.round', { 'aria-label': 'Close this note', onclick: () => { d.hush = { ...d.hush, [k]: 1 }; notes(); } }, icon('close'));
  if (d.readOnly && !d.hush?.ro) out.push(line('lock', 'The maker of this file has locked it against changes. You can read it here.', x('ro')));
  for (const s of (d.seals || []).slice(0, 1)) if (!d.hush?.seal) out.push(line(s.state === 'ok' ? 'seal' : 'warn', s.state === 'ok' ? `Sealed by ${s.name}. Not changed since. Saving changes takes the seal off.` : `This file has a seal, but: ${s.why}`, x('seal')));
  if (d.request?.fields.some((f) => !f.done) && !me && !tool && !d.hush?.req) out.push(line('people', `This file asks ${d.request.people.map((p) => p.name).join(' and ')} to sign.`, el('button.oa-btn', { onclick: () => who() }, 'Sign'), x('req')));
  $('note').replaceChildren(...out);
}

/* ---------- pages view ---------- */
const chosen = new Set(); const after = () => (chosen.size ? Math.max(...[...chosen].map((id) => S.doc.pages.findIndex((p) => p.id === id))) + 1 : S.doc.pages.length);
function shift(by) { const at = Math.min(...[...chosen].map((id) => S.doc.pages.findIndex((p) => p.id === id))); D.movePages([...chosen], at + by); }
const small = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { small.unobserve(e.target); thumb(e.target); } }, { root: $('scroll'), rootMargin: '300px' });
async function thumb(b) {
  const p = D.page(b.dataset.id); if (!p) return; const k = 150 / Math.max(p.w, p.h) * 2; let c;
  if (p.src === null) { c = document.createElement('canvas'); c.width = p.w * k; c.height = p.h * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } else c = await eng.draw(S.shown[p.src], p.index, k, p.rot);
  const x = c.getContext('2d'); for (const it of p.items) { x.save(); x.translate(it.cx * k, it.cy * k); x.rotate(((it.angle || 0) * Math.PI) / 180); x.scale(k, k); x.translate(-it.w / 2, -it.h / 2); x.globalAlpha = it.opacity ?? (it.type === 'hl' ? 0.4 : 1); x.fillStyle = x.strokeStyle = it.color || '#000'; x.lineCap = x.lineJoin = 'round';
    if (it.type === 'text') { if (it.bg) { x.fillStyle = it.bg; x.fillRect(-1, 0, it.w + 2, it.h); x.fillStyle = it.color; } x.font = `${it.bold ? 700 : 400} ${it.size}px ${eng.CSS[it.font] || eng.CSS.sans}`; it.text.split('\n').forEach((l, i) => x.fillText(l, 0, it.size * (LINE * i + BASE))); }
    else if (it.type === 'image') { const im = new Image(); im.src = urlOf(S.doc.assets[it.asset]); await im.decode().catch(() => {}); x.drawImage(im, 0, 0, it.w, it.h); }
    else if (it.type === 'ink') { x.lineWidth = it.width; for (const q of it.paths) x.stroke(new Path2D(svgPath(q, it.w, it.h))); }
    else if (MARKS[it.type]) { x.lineWidth = Math.max(1, it.h * 0.12); for (const q of MARKS[it.type]) { x.beginPath(); q.forEach(([a, b2]) => x.lineTo(a * it.w, b2 * it.h)); x.stroke(); } } else if (it.type === 'box') { x.lineWidth = 1.5; x.strokeRect(0, 0, it.w, it.h); } else { if (it.type === 'redact') x.fillStyle = '#000'; x.fillRect(0, 0, it.w, it.h); } x.restore(); }
  b.querySelector('canvas,.wait')?.replaceWith(c);
}
function sorter() {
  const ids = S.doc.pages.map((p) => p.id); for (const c of [...chosen]) if (!ids.includes(c)) chosen.delete(c);
  $('sorter').replaceChildren(...S.doc.pages.map((p, i) => { const b = el('button.thumb' + (chosen.has(p.id) ? '.on' : ''), { 'data-id': p.id, draggable: true, 'aria-pressed': String(chosen.has(p.id)), 'aria-label': `Page ${i + 1}`, onclick: () => { chosen.has(p.id) ? chosen.delete(p.id) : chosen.add(p.id); b.classList.toggle('on'); b.setAttribute('aria-pressed', String(chosen.has(p.id))); tray(); }, ondragstart: (e) => { if (!chosen.has(p.id)) { chosen.clear(); chosen.add(p.id); } e.dataTransfer.setData('text/plain', 'page'); }, ondragover: (e) => { e.preventDefault(); b.classList.add('to'); }, ondragleave: () => b.classList.remove('to'), ondrop: (e) => { if (e.dataTransfer.files.length) return; e.stopPropagation(); e.preventDefault(); const before = S.doc.pages.slice(0, i).filter((q) => !chosen.has(q.id)).length; D.movePages([...chosen], before); } }, el('div.wait', { style: `width:${100 * Math.min(1, p.w / p.h)}px;aspect-ratio:${p.w}/${p.h}` }), String(i + 1)); small.observe(b); return b; }));
}

/* ---------- finding, zooming ---------- */
const hits = { q: '', list: [], at: 0 };
function clearHits() { hits.q = ''; hits.list = []; S.doc.pages.forEach(layer); }
export const search = doing('Looking…', async (q) => { hits.q = q; hits.list = await D.findText(q); hits.at = 0; S.doc.pages.forEach(layer); tray(); if (!q.trim()) return hits; if (!hits.list.length) say('No match. Words inside pictures can\'t be found'); else hop(0); return hits; });
function hop(n) { hits.at = (hits.at + n + hits.list.length) % hits.list.length; const h = hits.list[hits.at]; layer(h.page); S.doc.pages.forEach(layer); reveal(h.page, h.y); tray(); }
export function reveal(id, y = 0) { if (tab === 'pages') go('read'); const s = pageEl(id), R = $('scroll'); R.scrollTo({ top: R.scrollTop + s.getBoundingClientRect().top - R.getBoundingClientRect().top + y * zoom - R.clientHeight * 0.36, behavior: 'instant' }); }
const fitZoom = () => { const w = Math.max(...S.doc.pages.map((p) => p.w)); return Math.min(1.5, ($('scroll').clientWidth - 16) / w); };
function setZoom(z, keepAt) { z = Math.max(0.25, Math.min(5, z)); const R = $('scroll'), k = z / zoom, y = keepAt ?? R.clientHeight / 2, x = R.clientWidth / 2, top = (R.scrollTop + y - 76) * k - y + 76, left = (R.scrollLeft + x) * k - x; zoom = z; for (const s of $('pages').children) s.style.setProperty('--z', z); S.doc.pages.forEach(layer); R.scrollTop = top; R.scrollLeft = left; clearTimeout(tick); tick = setTimeout(() => { for (const s of $('pages').children) if (s.near) paint(s); }, 160); }
{ let from = 0, k = 1; const R = $('scroll'), dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  R.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && !$('pages').hidden) from = dist(e.touches); }, { passive: true });
  R.addEventListener('touchmove', (e) => { if (from && e.touches.length === 2) { e.preventDefault(); k = dist(e.touches) / from; $('pages').style.transform = `scale(${k})`; } }, { passive: false });
  R.addEventListener('touchend', () => { if (from) { from = 0; $('pages').style.transform = ''; if (k !== 1) setZoom(zoom * k); k = 1; } });
  R.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); setZoom(zoom * Math.exp(-e.deltaY / 300), e.clientY - R.getBoundingClientRect().top); } }, { passive: false });
  R.addEventListener('scroll', () => { const w = $('where'); if (w && S.doc && tab !== 'pages') w.textContent = sizeNow(); }, { passive: true }); }
let wide = innerWidth; addEventListener('resize', () => { if (S.doc && innerWidth !== wide) { wide = innerWidth; setZoom(fitZoom()); } });
addEventListener('keydown', (e) => {
  if (!S.doc || e.target.closest?.('input,textarea,select,[contenteditable],dialog')) return; const c = e.ctrlKey || e.metaKey, p = picked && S.doc.pages.find((q) => q.items.some((i) => i.id === picked)), it = p?.items.find((i) => i.id === picked);
  if (c && e.key === 'z') { e.preventDefault(); picked = null; e.shiftKey ? D.redo() : D.undo(); } else if (c && e.key === 'y') { e.preventDefault(); D.redo(); } else if (c && e.key === 's') { e.preventDefault(); save(); } else if (c && e.key === 'f') { e.preventDefault(); go('read'); $('find').focus(); }
  else if (it && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); D.mark(); p.items = p.items.filter((i) => i !== it); picked = null; D.changed('items', p.id); tray(); } else if (it && /^Arrow/.test(e.key)) { e.preventDefault(); D.mark(); const n = e.shiftKey ? 10 : 1; if (/Left|Right/.test(e.key)) it.cx += e.key === 'ArrowLeft' ? -n : n; else it.cy += e.key === 'ArrowUp' ? -n : n; D.changed('items', p.id); } else if (e.key === 'Escape') { if (tool) setTool(null); else select(null); }
});

/* ---------- signing ---------- */
/** Steps that count as signing need a real touch. An assistant's taps are not, so it can never sign for someone. */
const person = (f) => (e, ...a) => (e.isTrusted ? f(e, ...a) : say('Only you can sign. Your assistant can\'t do this step.'));
export async function myName(title = 'Your name') { const was = await keep.get('me', 'name'), n = await askText(title, 'Name', { value: was || '', yes: 'Use this name' }); if (n?.trim()) { await keep.put('me', 'name', n.trim()); return n.trim(); } return null; }
/** Lets the person draw, type or photograph a signature. Only a person can finish this. */
export function signatureSheet(kind = 'signature', name = '') {
  return sheet(kind === 'initials' ? 'Your initials' : 'Your signature', (done) => {
    const body = el('div.body'), saved = el('div'); let way = 'draw', strokes = [], face = 'Dancing Script', keepIt = false;
    keep.get('me', kind + 's').then((l = []) => { if (l.length) saved.replaceChildren(el('div.sigs', l.map((s, i) => el('div.sig', el('button.link', { style: 'position:absolute;inset:0;width:100%;height:100%;z-index:1', 'aria-label': `Use saved ${kind} ${i + 1}`, onclick: person(() => done(s)) }), s.paths ? svgOf(s.w, s.h, s.paths.map((q) => ({ d: svgPath(q, s.w, s.h), stroke: s.color, 'stroke-width': s.width }))) : el('img', { src: urlOf(s.asset), alt: '' }), el('button.round', { style: 'position:absolute;right:-2px;top:-2px;z-index:2;color:#101814', 'aria-label': 'Forget this one', onclick: async (e) => { e.target.closest('.sig').remove(); await keep.put('me', kind + 's', l.filter((x) => x !== s)); } }, icon('close')))))); });
    const finish = async (s) => { if (!s) return say(way === 'type' ? 'Type your name first' : 'Draw your signature first'); if (keepIt) await keep.put('me', kind + 's', [s, ...((await keep.get('me', kind + 's')) || [])].slice(0, 4)); done(s); };
    const fill = () => {
      const seg = el('div.seg', [['draw', 'Draw'], ['type', 'Type'], ['photo', 'Photo']].map(([k, n]) => el('button' + (way === k ? '.on' : ''), { 'aria-pressed': String(way === k), onclick: () => { way = k; fill(); } }, n)));
      const save = el('label.opt.oa-glass', el('input', { type: 'checkbox', checked: keepIt, onchange: (e) => { keepIt = e.target.checked; } }), el('span', el('b', 'Keep it on this device'), el('small', 'So you can use it again. Leave this off on a shared device.')));
      const use = (f) => el('button.oa-btn', { onclick: person(() => f().catch(oops)) }, 'Use this');
      if (way === 'draw') {
        strokes = []; const svg = svgOf(100, 100, []); svg.removeAttribute('viewBox'); const pad = el('div.pad', { 'aria-label': 'Draw here', role: 'img' }, svg); let q = null, line;
        const at = (e) => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
        pad.onpointerdown = (e) => { if (!e.isTrusted) return person()(e); e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch { /* a scripted tap */ } q = [at(e)]; strokes.push(q); line = svgOf(1, 1, [{ d: '', stroke: '#101814', 'stroke-width': 3 }]).firstChild; svg.append(line); };
        pad.onpointermove = (e) => { if (!q) return; const p = at(e), l = q[q.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 2) { q.push(p); line.setAttribute('d', svgPath(q, 1, 1)); } }; pad.onpointerup = pad.onpointercancel = () => { q = null; };
        body.replaceChildren(saved, seg, pad, save, el('div.row', el('button.oa-btn.quiet', { onclick: fill }, 'Clear'), use(async () => { if (strokes.flat().length < 4) return finish(null); const i = inkItem(strokes, 3, '#101814'); return finish({ paths: i.paths, w: i.w, h: i.h, width: 3, color: '#101814' }); })));
      } else if (way === 'type') {
        const i = el('input.oa-field', { value: name, placeholder: kind === 'initials' ? 'Your initials' : 'Your name', 'aria-label': 'Your name', autocomplete: 'name', oninput: () => { name = i.value; faces.forEach((f) => { f.textContent = name || 'Your name'; }); } }), faces = ['Dancing Script', 'Caveat'].map((n) => el('button.typed' + (face === n ? '.on' : ''), { style: `font-family:"${n}",cursive`, 'aria-label': 'Style ' + n, onclick: (e) => { face = n; faces.forEach((f) => f.classList.toggle('on', f === e.currentTarget)); } }, name || 'Your name'));
        body.replaceChildren(saved, seg, i, ...faces, save, use(async () => { if (!name.trim()) return finish(null); await document.fonts.load(`160px "${face}"`, name); const c = document.createElement('canvas'), x = c.getContext('2d'), f = `160px "${face}", cursive`; x.font = f; c.width = x.measureText(name).width + 120; c.height = 320; x.font = f; x.fillStyle = '#101814'; x.fillText(name, 60, 205); const a = await eng.inkFrom(c); return finish(a && { asset: { mime: a.mime, bytes: a.bytes }, w: a.w, h: a.h }); })); setTimeout(() => i.focus(), 50);
      } else body.replaceChildren(saved, seg, el('p', 'Sign on white paper, take a photo, and pick it here. The paper is taken away and the ink stays.'), save, el('button.oa-btn', { onclick: person(async () => { const [f] = await choose(PICS); if (!f) return; try { const a = await eng.inkFrom(await createImageBitmap(f), true); if (!a) return say('No ink was found in that photo'); await finish({ asset: { mime: a.mime, bytes: a.bytes }, w: a.w, h: a.h }); } catch (e) { oops(e); } }) }, 'Pick a photo'));
    };
    fill(); return body;
  });
}
function signItem(s, maxW, maxH) { const k = Math.min(maxW / s.w, maxH / s.h), size = { w: s.w * k, h: s.h * k, sign: true }; if (s.paths) return { type: 'ink', paths: s.paths, width: Math.max(0.9, s.width * k), color: s.color, ...size }; const id = uid(); S.doc.assets[id] = s.asset; return { type: 'image', asset: id, ...size }; }
export async function signHere(kind = 'signature') { const s = await signatureSheet(kind, (await keep.get('me', 'name')) || ''); if (!s) return false; go('sign'); const p = S.doc.pages[current()]; place(p, signItem(s, kind === 'initials' ? 70 : 190, kind === 'initials' ? 34 : 62)); say('Drag it to the right place'); return true; }

/* asking others */
let me = null, nowWho = null; const KIND = { sign: ['Signature', 170, 44], initials: ['Initials', 60, 30], name: ['Name', 150, 24], date: ['Date', 100, 24], text: ['Text', 150, 24] };
export function endSetup() { S.doc.hush = { ...S.doc.hush, req: 1 }; setTool(null); notes(); }
const nameFor = (id) => S.doc.request.people.find((p) => p.id === id)?.name || '';
function askBox(f, z) { const mineNow = me?.id === f.who, setting = tool?.field, d = el('button.ask' + (mineNow ? '.now' : me ? '.off' : ''), { 'aria-label': `${KIND[f.kind][0]} for ${nameFor(f.who)}`, style: `left:${(f.cx - f.w / 2) * z}px;top:${(f.cy - f.h / 2) * z}px;width:${f.w * z}px;height:${f.h * z}px;font-size:${Math.max(9, Math.min(13, f.h * 0.38 * z))}px` }, setting || !me ? `${KIND[f.kind][0]}: ${nameFor(f.who)}` : KIND[f.kind][0]); d.onclick = (e) => { if (setting) { D.mark(); S.doc.request.fields = S.doc.request.fields.filter((x) => x.id !== f.id); D.changed('all'); say('Box taken away', ['Undo', D.undo]); } else if (mineNow) person(() => answerField(f))(e); else if (!me) who(); }; return d; }
export async function askPeople() {
  if (S.doc.readOnly) return go('sign'); const was = S.doc.request?.people || [];
  const people = await sheet('Who needs to sign?', (done) => { const list = el('div.list'), row = (p) => { const r = el('div.who', el('input.oa-field', { value: p?.name || '', placeholder: 'Name', 'aria-label': 'Name of a person', 'data-id': p?.id || uid() }), el('button.round', { 'aria-label': 'Take away', onclick: () => r.remove() }, icon('close'))); return r; }; list.append(...(was.length ? was : [null, null]).map(row)); return el('form.body', { onsubmit: (e) => { e.preventDefault(); const l = [...list.querySelectorAll('input')].map((i) => ({ id: i.dataset.id, name: i.value.trim() })).filter((p) => p.name); if (!l.length) return say('Write at least one name'); done(l); } }, el('p', 'You put boxes where each person signs, then send the file yourself. They open it in ' + APP + ' and it leads them to their boxes.'), list, el('button.link', { onclick: () => { const r = row(); list.append(r); r.firstChild.focus(); } }, 'Add a person'), el('button.oa-btn', { type: 'submit' }, 'Next')); });
  if (!people) return; prepare(people);
}
export function prepare(people) { D.mark(); const old = S.doc.request?.fields || []; S.doc.request = { v: 1, title: S.doc.name.replace(/\.pdf$/i, ''), sum: S.doc.request?.sum || S.doc.sum, people, fields: old.filter((f) => people.some((p) => p.id === f.who)), log: S.doc.request?.log || [] }; D.changed('all'); me = null; nowWho = people[0].id; go('sign'); setTool({ field: 'sign' }); bars(); }
function peopleTray() { const ps = S.doc.request.people, next = () => { nowWho = ps[(ps.findIndex((p) => p.id === nowWho) + 1) % ps.length].id; tray(); }; return [tl('Done', 'check', async () => { const n = S.doc.request.fields.length; endSetup(); if (!n) { S.doc.request = null; D.changed('all'); return; } if (await ask('Ready to send', `The file has ${n} ${n === 1 ? 'box' : 'boxes'} to fill in. Save it, then send it to ${ps.map((p) => p.name).join(' and ')} one after the other. Each person signs and passes the saved file on.`, 'Save the file')) save(); }), el('button.tool.on', { onclick: next, 'aria-label': `Boxes for ${nameFor(nowWho)}. Tap for the next person` }, icon('people'), el('span', nameFor(nowWho).slice(0, 12))), ...Object.entries({ sign: 'sign', initials: 'pen', name: 'text', date: 'date', text: 'edit' }).map(([k, ic]) => tl(KIND[k][0], ic, () => { tool = { field: k }; tray(); }, tool.field === k))]; }
export function placeField(p, x, y, kind = tool.field, whoId = nowWho) { D.mark(); const [, w, h] = KIND[kind], f = { id: uid(), who: whoId, kind, page: p.id, cx: Math.max(w / 2, Math.min(p.w - w / 2, x)), cy: Math.max(h / 2, Math.min(p.h - h / 2, y)), w, h }; S.doc.request.fields.push(f); D.changed('all'); return f; }
const mine = () => (S.doc.request?.fields || []).filter((f) => !f.done && f.who === me?.id).sort((a, b) => S.doc.pages.findIndex((p) => p.id === a.page) - S.doc.pages.findIndex((p) => p.id === b.page) || a.cy - b.cy);
async function who() { const r = S.doc.request, open = r.people.filter((p) => r.fields.some((f) => f.who === p.id && !f.done)); const p = await sheet('Who are you?', (done) => el('div.body', open.map((q) => el('button.oa-btn.quiet', { onclick: person(() => done(q)) }, q.name)), el('p', 'Sign only for yourself.'))); if (!p) return; me = p; go('sign'); bars(); S.doc.pages.forEach(layer); nextField(); }
function nextField() { const f = mine()[0]; if (f) reveal(f.page, f.cy); }
let lastSig = {};
async function answerField(f) {
  const p = D.page(f.page), left = f.cx - f.w / 2; let it;
  if (f.kind === 'sign' || f.kind === 'initials') { const s = (lastSig[f.kind] ||= await signatureSheet(f.kind === 'sign' ? 'signature' : 'initials', f.kind === 'sign' ? me.name : '')); if (!s) return; it = signItem(s, f.w, f.h); }
  else { const t = f.kind === 'date' ? today() : f.kind === 'name' ? me.name : await askText('Fill in', 'Your answer'); if (!t) return; it = D.textItem(t, 0, 0, { size: 12 }); }
  D.mark(); const box = S.doc.request.fields.find((x) => x.id === f.id); D.add(p.id, { ...it, cx: left + it.w / 2, cy: f.cy + (f.kind === 'sign' ? f.h - it.h : 0) / 2 }, true); box.done = new Date().toISOString(); box.by = me.name; D.changed('all'); tray(); if (mine().length) nextField(); else say(`All done, ${me.name}. Save the file to keep it`, ['Save', () => save()]);
}

/* ---------- saving ---------- */
const size = (n) => (n < 1e6 ? Math.max(1, Math.round(n / 1000)) + ' KB' : (n / 1e6).toFixed(1) + ' MB');
export async function identity(name) { let id = await keep.get('me', 'seal'); if (!id || id.name !== name || !id.key) { id = await makeIdentity(name); await keep.put('me', 'seal', id); } return id; }
/** What the last page says about who signed. */
export const record = () => { const r = S.doc.request; if (!r || !r.fields.some((f) => f.done)) return null; return { title: r.title, sum: r.sum, people: r.people.flatMap((p) => { const f = r.fields.filter((x) => x.who === p.id && x.done); if (!f.length) return []; const n = {}; f.forEach((x) => { n[KIND[x.kind][0].toLowerCase()] = (n[KIND[x.kind][0].toLowerCase()] || 0) + 1; }); return [{ name: p.name, what: 'Filled in: ' + Object.entries(n).map(([k, v]) => (v > 1 ? `${k} (${v})` : k)).join(', '), when: new Date(f.map((x) => x.done).sort().pop()).toString().replace(/ \(.*/, '') }]; }) }; };
async function save(only) {
  const d = S.doc; if (d.readOnly) return go('sign'); const all = d.pages.filter((p) => !only || only.includes(p.id)).flatMap((p) => p.items), covered = all.some((i) => i.type === 'cover' || i.bg), black = all.some((i) => i.type === 'redact'), signed = all.some((i) => i.sign) || d.request?.fields.some((f) => f.done), open = d.request?.fields.some((f) => !f.done), done = d.request && !open && d.request.fields.length;
  const out = await sheet(only ? 'Save these pages' : 'Save', (close, dlg) => {
    const o = { seal: !!done && !only, record: !!done && !only }, box = (k, t, note, on) => el('label.opt.oa-glass', el('input', { type: 'checkbox', checked: on, id: 'opt-' + k, onchange: (e) => { o[k] = e.target.checked; more(); } }), el('span', el('b', t), el('small', note)));
    const name = el('input.oa-field', { value: d.name.replace(/\.pdf$/i, '') + (only ? ' (part)' : ''), id: 'saveName', autocomplete: 'off' }), who1 = el('input.oa-field', { id: 'sealName', placeholder: 'Your name', 'aria-label': 'Name on the seal', autocomplete: 'name' }), pw = el('input.oa-field', { id: 'newPass', type: 'password', placeholder: 'New password', 'aria-label': 'New password', autocomplete: 'new-password' });
    keep.get('me', 'name').then((n) => { who1.value ||= me?.name || n || ''; }); const more = () => { who1.hidden = !o.seal; pw.hidden = !o.password; }; more();
    const go1 = (how, e) => o.seal && !e.isTrusted ? say('Only you can seal a file. Your assistant can\'t do this step.') : doing('Making the file…', async () => { if (o.seal && !who1.value.trim()) { who1.focus(); throw new Error('Write the name for the seal'); } if (o.password && !pw.value) { pw.focus(); throw new Error('Write the password'); } if (o.seal && o.password) throw new Error('A file can have a seal or a password, not both'); const n = (name.value.trim() || 'Document').replace(/[\\/:*?"<>|]/g, ' ') + '.pdf', bytes = await D.make({ flatten: o.flat, permanent: o.permanent, small: o.small, password: o.password ? pw.value : undefined, record: o.record ? record() : undefined, sealAs: o.seal ? await identity(who1.value.trim()) : undefined, reason: signed ? 'Signed' : undefined }, only); if (o.seal) keep.put('me', 'name', who1.value.trim()); close({ bytes, n, how }); })();
    const canShare = !saver && !!navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] });
    return el('div.body', el('label', { htmlFor: 'saveName' }, 'Name'), name,
      open && el('p', 'Some boxes are still open, so the next person can fill them in.'), black && el('p', 'Pages with something blacked out are saved as pictures, so nothing is left under the black.'),
      covered && box('permanent', 'Remove the old words for good', 'Without this, words you changed or whited out can still be found inside the file. Those pages become pictures.'),
      done && !only ? box('record', 'Add a page with who signed and when', 'It goes at the end.', true) : null,
      box('seal', 'Seal it', 'Any PDF reader can then show if someone changes the file later.', o.seal), who1, box('password', 'Lock it with a password', 'It can\'t be opened without it, not by us either.'), pw,
      box('small', 'Make it smaller', 'Photos inside lose some detail.'), Object.keys(d.form).length ? box('flat', 'Lock the form answers', 'The boxes become plain text.') : null,
      el('div.row.foot', canShare ? el('button.oa-btn.quiet', { onclick: (e) => go1('share', e) }, 'Share') : null, window.OpenAir?.connected && !PC ? el('button.oa-btn.quiet', { onclick: (e) => go1('send', e) }, 'Send to app') : null, el('button.oa-btn', { onclick: (e) => go1('save', e) }, 'Save the PDF')));
  });
  if (!out) return; try { await deliver(out.n, out.bytes, out.how); d.dirty = false; } catch (e) { if (e?.name !== 'AbortError') oops(e); }
}
export async function deliver(n, bytes, how) {
  const blob = new Blob([bytes], { type: n.endsWith('.zip') ? 'application/zip' : n.endsWith('.png') ? 'image/png' : n.endsWith('.txt') ? 'text/plain' : 'application/pdf' });
  if (how === 'share') return navigator.share({ files: [new File([blob], n, { type: blob.type })], title: n });
  if (PC) { const got = await PC.saveAs(n, bytes); if (got === null) throw Object.assign(new Error('Not saved'), { name: 'AbortError' }); return say(`Saved as ${got}, ${size(bytes.length)}`); }
  if (how === 'send') return OpenAirUI.sendTo(n, blob, 'pdf');
  if (window.OpenAir?.connected) { const name = await OpenAir.save(n, blob); return say(`Saved as ${name} in your ${FAMILY} folder`); }
  if (saver) { try { await saver.save({ filename: n, data: blob }); } catch (e) { throw new Error('The file was not saved.'); } return say(`Saved, ${size(bytes.length)}`); }
  const a = el('a', { href: URL.createObjectURL(blob), download: n }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); say(`Saved, ${size(bytes.length)}`);
}

/* ---------- more ---------- */
async function more() {
  const pickd = await sheet('More', (done) => el('div.body', el('div.tiles', { style: 'margin:0' }, [['Ask AI', 'ai', 'think'], ['Page numbers', 'number', 'num'], ['Words across the page', 'water', 'water'], ['Pages to pictures', 'image', 'pics'], ['Check the seal', 'seal', 'seal'], ['Ask people to sign', 'people', 'ask'], PC ? ['Connect my assistant', 'link', 'ai'] : ['Other apps', 'more', 'apps'], ['About and licenses', 'info', 'about']].map(([n, ic, k]) => el('button.tile.oa-glass', { onclick: () => done(k) }, icon(ic), n)))));
  if (pickd === 'think') return askAI(() => Math.max(0, current()), deliver);
  if (pickd === 'num') { D.numberPages(); say('Numbers added at the bottom', ['Undo', D.undo]); }
  if (pickd === 'water') { const t = await askText('Words across the page', 'Words, such as DRAFT', { value: 'DRAFT', yes: 'Add to every page' }); if (t) { D.watermark(t.trim()); say('Added to every page', ['Undo', D.undo]); } }
  if (pickd === 'pics') await doing('Making pictures…', async () => { const pics = await toPictures(); if (pics.length === 1) return deliver(pics[0].name, pics[0].bytes); return deliver(S.doc.name.replace(/\.pdf$/i, '') + ' pictures.zip', zip(pics)); })();
  if (pickd === 'seal') showSeals(S.doc.seals || [], S.doc.name); if (pickd === 'ask') askPeople(); if (pickd === 'ai') connectAI(); if (pickd === 'apps') OpenAirUI.menu('pdf'); if (pickd === 'about') about();
}
async function toPictures() { const b = await D.make(), q = await eng.show(b), out = []; for (let i = 0; i < q.numPages; i++) out.push({ name: `${S.doc.name.replace(/\.pdf$/i, '')} ${i + 1}.png`, bytes: await eng.bytesOf(await eng.draw(q, i, 2), 'image/png') }); q.loadingTask.destroy(); return out; }
function zip(files) { // stored, not squeezed: the pictures already are
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; }), crc = (b) => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; }, parts = [], dir = []; let at = 0;
  for (const f of files) { const n = new TextEncoder().encode(f.name), h = new DataView(new ArrayBuffer(30)), c = crc(f.bytes), set = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, f.bytes.length, true); v.setUint32(o + 18, f.bytes.length, true); v.setUint16(o + 22, n.length, true); v.setUint16(o + 8, 0x21, true); }; h.setUint32(0, 0x04034b50, true); set(h, 4); const e = new DataView(new ArrayBuffer(46)); e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); set(e, 6); e.setUint32(42, at, true); parts.push(new Uint8Array(h.buffer), n, f.bytes); dir.push(new Uint8Array(e.buffer), n); at += 30 + n.length + f.bytes.length; }
  const len = dir.reduce((s, b) => s + b.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, len, true); e.setUint32(16, at, true); const all = [...parts, ...dir, new Uint8Array(e.buffer)], o = new Uint8Array(at + len + 22); let i = 0; for (const b of all) { o.set(b, i); i += b.length; } return o;
}
function showSeals(l, name) { const T = { ok: ['check', 'Not changed since it was sealed'], changed: ['warn', 'Changed after it was sealed'], added: ['warn', 'Something was added after this seal'], unknown: ['info', 'Could not be checked'] }; return sheet('Seals', (done) => el('div.body', el('p', { style: 'overflow-wrap:anywhere' }, name), l.length ? l.map((s) => el('div.fact.oa-glass', icon(T[s.state][0]), el('span', el('b', T[s.state][1]), el('small', [s.name && `Sealed by ${s.name}`, s.when && s.when.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }), s.state === 'unknown' && s.why].filter(Boolean).join('. '))))) : el('p', 'This file has no seal.'), l.length ? el('p', 'A seal shows if a file changed. The name is the one the person typed, so ask them if you need to be sure who it was.') : null, el('button.oa-btn', { onclick: () => done() }, 'OK'))); }
async function connectAI() { const a = await PC.agent(), copy = (t, w) => person(async () => { try { await navigator.clipboard.writeText(t); say(`${w} copied`); } catch { say('Copying did not work'); } }); sheet('Connect my assistant', (done) => el('div.body', el('p', 'Your assistant can use this app while it is open. Copy these two into its settings for a remote MCP server.'), el('div.row', el('button.oa-btn.quiet', { onclick: copy(a.address, 'Address') }, 'Copy address'), el('button.oa-btn.quiet', { onclick: copy(a.key, 'Key') }, 'Copy key')), el('p', 'Give the key only to an assistant you trust. It works on this computer only, and it can never sign for you.'), el('button.oa-btn', { onclick: () => done() }, 'OK'))); }
async function about() { let lic = ''; try { lic = await (await fetch('licenses.txt')).text(); } catch { /* shown without */ } sheet(APP, (done) => el('div.body', el('p', `${BY.replace('b', 'B')}. Version ${VERSION}. Your files are opened, changed and signed on this device. Nothing is sent anywhere, except when you use Ask AI with an online model: it tells you first.`), el('p', `${APP} is Timidlly's own app, built with the free engines below. It is not made or endorsed by their makers.` + (PC ? ' The window is built with Electron and Chromium; their licenses are in the app\'s folder.' : '')), lic ? el('pre.lic', { tabIndex: 0 }, lic) : null, el('button.oa-btn', { onclick: () => done() }, 'OK'))); }
$('about').onclick = about;

/* ---------- what the screen does when the document changes ---------- */
S.on = (what, id) => {
  if (what === 'home') { me = null; tool = null; typing = null; picked = null; chosen.clear(); $('work').hidden = true; $('home').hidden = false; $('pages').replaceChildren(); $('note').replaceChildren(); document.title = APP; return setTimeout(recents, 250); }
  if (what === 'new') { me = null; tool = null; typing = null; picked = null; chosen.clear(); lastSig = {}; hits.q = ''; hits.list = []; tab = 'read'; $('home').hidden = true; $('work').hidden = false; $('pages').hidden = false; $('sorter').hidden = true; $('pages').classList.remove('drawing'); $('pages').replaceChildren(); zoom = fitZoom(); $('scroll').scrollTop = 0; document.title = `${S.doc.name}, ${APP}`; lay(); return bars(); }
  if (what === 'items') layer(id); else if (what === 'form') S.doc.pages.forEach(layer); else { lay(); if (tab === 'pages') sorter(); }
  bars();
};
home();
eng.startWorker().finally(() => { document.documentElement.dataset.app = 'ready'; });
if (window.claude?.use) window.claude.use('downloads').then((d) => { saver = d; });
connect();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.claude && !PC && !new URLSearchParams(location.search).has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});
if (PC) PC.onOpen((l) => doing('Opening…', async () => { const f = await PC.read(l[l.length - 1]); await openFile(new File([f.bytes], f.name, { type: /\.pdf$/i.test(f.name) ? 'application/pdf' : /\.png$/i.test(f.name) ? 'image/png' : 'image/jpeg' })); })());
if (window.launchQueue) launchQueue.setConsumer(async (l) => { if (l.files.length) await doing('Opening…', async () => openFile(await l.files[0].getFile()))(); });
