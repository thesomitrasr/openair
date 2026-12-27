// The open document and everything that can be done to it. The buttons and the OpenAir assistant both use these.
import { build, openSource, pageList, readRequest, PDFDocument, pickPages } from '../core/build.js';
import { checkSeals, sha256, hex } from '../core/seal.js';
import { turnItem, LINE, BASE } from '../core/geometry.js';
import * as eng from './engine.js';
import { uid, keep } from './lib.js';

export const S = { doc: null, shown: {}, past: [], next: [], on: () => {} }; // on(what, pageId): the screen redraws
export const page = (id) => S.doc.pages.find((p) => p.id === id);
const need = () => { if (!S.doc) throw new Error('No PDF is open.'); if (S.doc.readOnly) throw new Error('The maker of this file has locked it against changes.'); return S.doc; };
const snap = () => JSON.stringify({ pages: S.doc.pages, form: S.doc.form, request: S.doc.request });
let before = null, saver;
/** Remember this point, so Undo can come back to it. Call before a change. */
export function mark() { need(); const s = snap(); if (S.past[S.past.length - 1] !== s) { S.past.push(s); if (S.past.length > 80) S.past.shift(); } S.next = []; before = s; }
export function changed(what = 'pages', id) { S.doc.dirty = true; S.on(what, id); clearTimeout(saver); saver = setTimeout(remember, 1200); }
function step(from, to) { if (!from.length) return false; to.push(snap()); Object.assign(S.doc, JSON.parse(from.pop())); changed('all'); return true; }
export const undo = () => { while (S.past.length && S.past[S.past.length - 1] === snap()) S.past.pop(); return step(S.past, S.next); };
export const redo = () => step(S.next, S.past);
export async function remember() { const d = S.doc; if (!d || d.readOnly || d.private) return; await keep.put('docs', d.id, { ...JSON.parse(snap()), id: d.id, name: d.name, at: Date.now(), sources: d.sources, assets: d.assets, base: d.base, sum: d.sum, count: d.pages.length }); const all = (await keep.all('docs')).sort((a, b) => b.at - a.at); for (const o of all.slice(8)) await keep.del('docs', o.id); }

const withIds = (l) => l.map((p) => ({ ...p, id: uid() }));
async function addSource(bytes, password) {
  const shown = await eng.show(bytes, password), ro = await eng.lockedAgainstChanges(shown);
  let src; try { src = await openSource(bytes, password); } catch (e) { if (ro) return { shown, ro, bytes }; throw new Error('This file is damaged in a way that can\'t be changed safely.'); }
  return { shown, ro, ...src };
}
async function leave() { clearTimeout(saver); if (S.doc?.dirty) await remember(); }
export async function open(bytes, name, password) {
  const s = await addSource(bytes, password), id = uid(); await leave();
  if (s.ro) { const n = s.shown.numPages, pages = []; for (let i = 0; i < n; i++) { const v = (await s.shown.getPage(i + 1)).getViewport({ scale: 1 }); pages.push({ id: uid(), src: 'a', index: i, rot: 0, base: 0, w: v.width, h: v.height, items: [] }); } S.shown = { a: s.shown }; S.doc = { id, name, sources: {}, base: 'a', pages, assets: {}, form: {}, request: null, readOnly: true, seals: [] }; }
  else {
    if (s.wasLocked) s.shown = await eng.show(s.bytes);
    const pdf = await PDFDocument.load(s.bytes, { updateMetadata: false, throwOnInvalidObject: false });
    S.shown = { a: s.shown }; S.doc = { id, name, sources: { a: { bytes: s.bytes } }, base: 'a', pages: withIds(pageList(pdf, 'a')), assets: {}, form: {}, request: readRequest(pdf), seals: s.wasLocked ? [] : await checkSeals(bytes).catch(() => []), sum: hex(await sha256(bytes)), private: s.wasLocked };
    if (S.doc.request) S.doc.request.fields = S.doc.request.fields.filter((f) => S.doc.pages[f.page] && S.doc.request.people.some((p) => p.id === f.who)).map((f) => ({ ...f, page: S.doc.pages[f.page].id }));
  }
  S.past = []; S.next = []; S.on('new'); return S.doc;
}
export async function reopen(o) { await leave(); S.shown = {}; for (const [k, s] of Object.entries(o.sources)) S.shown[k] = await eng.show(s.bytes); S.doc = { ...o, seals: [] }; S.past = []; S.next = []; S.on('new'); }
export function close() { clearTimeout(saver); const d = S.doc; if (d?.dirty) remember(); S.doc = null; S.on('home'); }

/** Adds PDFs and pictures as pages. at: position, or the end. */
export async function addFiles(files, at) {
  const d = need(), fresh = [];
  for (const f of files) {
    const b = new Uint8Array(await f.arrayBuffer());
    if (isPdf(b)) { const s = await addSource(b); if (s.ro) throw new Error(`"${f.name}" is locked against changes by its maker.`); const k = uid(); d.sources[k] = { bytes: s.bytes }; S.shown[k] = s.wasLocked ? await eng.show(s.bytes) : s.shown; fresh.push(...withIds(pageList(await PDFDocument.load(s.bytes, { updateMetadata: false, throwOnInvalidObject: false }), k))); }
    else fresh.push(await picturePage(f, d.assets));
  }
  mark(); d.pages.splice(at ?? d.pages.length, 0, ...fresh); changed('all'); return fresh.length;
}
async function picturePage(f, assets) { const a = await eng.picture(f), id = uid(), wide = a.w > a.h, W = wide ? 841.89 : 595.28, H = wide ? 595.28 : 841.89, k = Math.min(W / a.w, H / a.h); assets[id] = { mime: a.mime, bytes: a.bytes }; return { id: uid(), src: null, index: 0, rot: 0, base: 0, w: a.w * k, h: a.h * k, items: [{ id: uid(), type: 'image', asset: id, cx: (a.w * k) / 2, cy: (a.h * k) / 2, w: a.w * k, h: a.h * k, angle: 0 }] }; }
export async function fromPictures(files) { const assets = {}, pages = []; for (const f of files) pages.push(await picturePage(f, assets)); S.shown = {}; S.doc = { id: uid(), name: 'Pictures.pdf', sources: {}, base: null, pages, assets, form: {}, request: null, seals: [] }; S.past = []; S.next = []; S.on('new'); changed('all'); }
export const isPdf = (b) => { const s = new TextDecoder('latin1').decode(b.subarray(0, 1024)); return s.includes('%PDF-'); };

export function turnPages(ids, quarter = 1) { mark(); const d = S.doc; for (const p of d.pages) if (ids.includes(p.id)) for (let i = 0; i < ((quarter % 4) + 4) % 4; i++) { p.items = p.items.map((it) => turnItem(it, p.h)); if (d.request) d.request.fields = d.request.fields.map((f) => (f.page === p.id ? { ...turnItem({ ...f, w: f.h, h: f.w }, p.h), angle: 0 } : f)); [p.w, p.h] = [p.h, p.w]; p.rot = (p.rot + 90) % 360; } changed('all'); }
export function deletePages(ids) { need(); if (ids.length >= S.doc.pages.length) throw new Error('A PDF needs at least one page.'); mark(); S.doc.pages = S.doc.pages.filter((p) => !ids.includes(p.id)); if (S.doc.request) S.doc.request.fields = S.doc.request.fields.filter((f) => !ids.includes(f.page)); changed('all'); }
export function movePages(ids, to) { mark(); const d = S.doc, moving = d.pages.filter((p) => ids.includes(p.id)), at = Math.max(0, Math.min(to, d.pages.length - moving.length)); d.pages = d.pages.filter((p) => !ids.includes(p.id)); d.pages.splice(at, 0, ...moving); changed('all'); }
export function copyPages(ids) { mark(); S.doc.pages = S.doc.pages.flatMap((p) => (ids.includes(p.id) ? [p, { ...structuredClone(p), id: uid(), items: p.items.map((i) => ({ ...i, id: uid() })) }] : [p])); changed('all'); }
export function blankPage(at) { mark(); const n = S.doc.pages[Math.max(0, Math.min(at, S.doc.pages.length) - 1)] || { w: 595.28, h: 841.89 }; S.doc.pages.splice(at, 0, { id: uid(), src: null, index: 0, rot: 0, base: 0, w: n.w, h: n.h, items: [] }); changed('all'); }

/** Puts something on a page and gives it back. */
export function add(pageId, it, quiet) { if (!quiet) mark(); const n = { id: uid(), angle: 0, color: '#101814', ...it }; page(pageId).items.push(n); changed('items', pageId); return n; }
export function fit(it) { const w = Math.max(it.minW || 0, eng.width(it.text || ' ', it.size, it), 4), h = it.size * LINE * it.text.split('\n').length, dx = (w - it.w) / 2 || 0, dy = (h - it.h) / 2 || 0, a = ((it.angle || 0) * Math.PI) / 180; it.cx += dx * Math.cos(a) - dy * Math.sin(a); it.cy += dx * Math.sin(a) + dy * Math.cos(a); it.w = w; it.h = h; return it; }
export const textItem = (text, x, y, o = {}) => fit({ type: 'text', text, size: 12, font: 'sans', color: '#101814', angle: 0, cx: x, cy: y, w: 0, h: 0, ...o });
export const linesOf = async (p) => (p.src === null ? [] : eng.lines(S.shown[p.src], p.index, p.rot));
/** New words over old ones, in the same size, place and colors. */
export function overLine(l, text, look = {}) { return textItem(text, l.x, l.base - l.size * BASE, { size: l.size, font: l.font, bold: l.bold, minW: l.w, bg: look.bg || '#ffffff', color: look.ink || '#101814' }); }

export async function findText(words, only) {
  const q = words.trim().toLowerCase(), hits = []; if (!q) return hits;
  for (const p of S.doc.pages) { if (only && !only.includes(p.id)) continue; for (const l of await linesOf(p)) { const t = l.text.toLowerCase(); for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) hits.push({ page: p.id, line: l, from: i, to: i + q.length, ...eng.span(l, i, i + q.length) }); } }
  return hits;
}
export function numberPages(style = '1 / 3') { mark(); const n = S.doc.pages.length; S.doc.pages.forEach((p, i) => { const t = style === '1' ? `${i + 1}` : `${i + 1} / ${n}`, it = textItem(t, 0, 0, { size: 10, tag: 'number' }); it.cx = p.w / 2; it.cy = p.h - 26; it.id = uid(); p.items = p.items.filter((x) => x.tag !== 'number').concat(it); }); changed('all'); }
export function watermark(text) { mark(); for (const p of S.doc.pages) { p.items = p.items.filter((x) => x.tag !== 'water'); if (!text) continue; const size = Math.min(110, (Math.hypot(p.w, p.h) * 0.62) / eng.width(text, 1, { bold: true })), it = textItem(text, 0, 0, { size, bold: true, tag: 'water', opacity: 0.16, color: '#019961' }); Object.assign(it, { cx: p.w / 2, cy: p.h / 2, angle: (-Math.atan2(p.h, p.w) * 180) / Math.PI, id: uid() }); p.items = [it, ...p.items]; } changed('all'); }
export function answer(name, value) { mark(); S.doc.form[name] = value; changed('form'); }

/** The finished file. */
export async function make(opt = {}, only) {
  const d = S.doc; if (d.readOnly) throw new Error('The maker of this file has locked it against changes.');
  const pages = only ? d.pages.filter((p) => only.includes(p.id)) : d.pages;
  const request = d.request && !only ? { ...d.request, fields: d.request.fields.map((f) => ({ ...f, page: pages.findIndex((p) => p.id === f.page) })) } : null;
  return build({ ...d, pages, request }, { textImage: eng.textImage, rasterize: eng.rasterize, recode: eng.recode, measure: (t, s, o) => eng.width(t, s, o), ...opt });
}
export const need1 = need, pick = (text) => pickPages(text, S.doc.pages.length).map((i) => S.doc.pages[i].id);
