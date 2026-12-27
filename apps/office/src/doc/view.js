// How the pieces of a document look on the screen: pictures, charts, shapes, tabs, tables. Own work of Timidlly.
import { DOMSerializer } from 'prosemirror-model';
import { TableMap } from 'prosemirror-tables';
import { schema, setDom, px, cls } from './schema.js';
import { parseIn } from './props.js';
import { mathml } from './math.js';
import { draw as drawChart } from '../chart.js';
import { deep } from '../xml.js';
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
let C = null; // the file whose pieces are being drawn: pictures live in it
export const inFile = (c, f) => { const was = C; C = c; try { return f(); } finally { C = was; } };
export function fillDraw(e, a, c) {
  e.className = 'draw k-' + a.kind + (a.pos ? ' away' : ''); e.style.cssText = `width:${a.w}px;height:${a.h}px;`; if (a.pos) float(e, a); e.replaceChildren(); const u = a.media && c.url(a.media);
  if (a.kind === 'image') { if (u) { const i = mk('img'); i.src = u; i.alt = a.alt || ''; i.draggable = false; if (a.crop) i.style.objectViewBox = `inset(${a.crop.map((v) => v + '%').join(' ')})`; if (a.rot) i.style.transform = `rotate(${a.rot}deg)`; e.append(i); } else e.append(mk('span', 'nopic', a.h > 24 && a.w > 60 ? 'Picture of a kind that can\'t be shown here (' + ((a.media || '').split('.').pop() || 'linked').toUpperCase() + '). It stays in the file.' : '')); }
  else if (a.kind === 'chart') { e.innerHTML = drawChart(a.data.chart, a.w, a.h, c.theme); }
  else if (a.data?.list) for (const s of a.data.list) e.append(shape(s, c)); else e.append(mk('span', 'nopic', a.h > 20 && a.w > 60 ? (a.data?.t || 'Drawing') + '. It stays in the file.' : ''));
}
function float(e, a) { const p = a.pos, d = p.d || [4.8, 12, 4.8, 12]; if (p.wrap === 'square') { const right = p.ax ? p.ax === 'right' || p.ax === 'outside' : p.x + a.w / 2 > 300; e.style.cssText += `float:${right ? 'right' : 'left'};margin:${d[0]}px ${right ? 0 : d[1]}px ${d[2]}px ${right ? d[3] : Math.max(0, p.ax ? 0 : p.x)}px;`; e.classList.add('fl'); } else if (p.wrap === 'topAndBottom') e.style.cssText += `display:block;margin:${d[0]}px ${p.ax === 'center' ? 'auto' : p.ax === 'right' ? '0 ' + d[2] + 'px auto' : 0 + 'px'} ${p.ax === 'right' ? '' : d[2] + 'px'} ${p.ax === 'center' ? 'auto' : p.ax === 'right' ? '' : Math.max(0, p.x) + 'px'};`; else { e.classList.add('abs'); if (p.back) e.style.zIndex = -1; } }
/** Puts pictures that lie freely on the page where the file says. box: {left, top, w, h, ml, mt, mr, mb} of their page, in the same space as the paragraph. */
export function placeAway(e, a, para, page) { const p = a.pos, col = page.w - page.ml - page.mr, hx = { page: 0, leftMargin: 0, rightMargin: page.w - page.mr, margin: page.ml, column: page.ml, character: page.ml }[p.rx] ?? page.ml, hw = { page: page.w, leftMargin: page.ml, rightMargin: page.mr }[p.rx] || col, x = p.ax ? hx + (p.ax === 'center' ? (hw - a.w) / 2 : p.ax === 'right' ? hw - a.w : 0) : hx + p.x; let y; if (/paragraph|line/.test(p.ry)) y = para.top + p.y; else { const vy = page.top + ({ page: 0, topMargin: 0, bottomMargin: page.h - page.mb, margin: page.mt }[p.ry] ?? page.mt), vh = { page: page.h, topMargin: page.mt, bottomMargin: page.mb }[p.ry] || page.h - page.mt - page.mb; y = p.ay ? vy + (p.ay === 'center' ? (vh - a.h) / 2 : p.ay === 'bottom' ? vh - a.h : 0) : vy + p.y; } e.style.left = page.left + x - para.left + 'px'; e.style.top = y - para.top + 'px'; }
function shape(s, c) {
  const e = mk('span', 'shp'); e.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${Math.max(1, s.h)}px;${s.rot ? `transform:rotate(${s.rot}deg);` : ''}`; if (s.media) { const u = c.url(s.media); if (u) { const i = mk('img'); i.src = u; e.append(i); return e; } }
  if (/line|connector/i.test(s.geo) && !s.body) { e.innerHTML = `<svg width="100%" height="100%" style="overflow:visible"><line x1="0" y1="0" x2="100%" y2="100%" stroke="${s.line || '#000'}" stroke-width="${s.lw}"/></svg>`; return e; }
  e.style.cssText += `background:${s.fill || 'none'};${s.line ? `box-shadow:inset 0 0 0 ${Math.max(0.7, s.lw)}px ${s.line};` : ''}border-radius:${s.geo === 'ellipse' ? '50%' : /round/i.test(s.geo) ? Math.min(s.w, s.h) * 0.167 + 'px' : 0};${s.ink ? `color:${s.ink};--auto:${s.ink};` : ''}`; const cp = { triangle: 'polygon(50% 0,100% 100%,0 100%)', diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)', rightArrow: 'polygon(0 25%,70% 25%,70% 0,100% 50%,70% 100%,70% 75%,0 75%)', leftArrow: 'polygon(100% 25%,30% 25%,30% 0,0 50%,30% 100%,30% 75%,100% 75%)', hexagon: 'polygon(20% 0,80% 0,100% 50%,80% 100%,20% 100%,0 50%)', homePlate: 'polygon(0 0,80% 0,100% 50%,80% 100%,0 100%)', chevron: 'polygon(0 0,75% 0,100% 50%,75% 100%,0 100%,25% 50%)' }[s.geo]; if (cp) e.style.clipPath = cp;
  if (s.body) { const b = mk('span', 'shb'); b.style.cssText = `padding:${s.pad.map((v) => v + 'px').join(' ')};justify-content:${{ ctr: 'center', b: 'flex-end' }[s.anchor] || 'flex-start'}`; const d = mk('div'); d.append(still(schema.nodeFromJSON(s.body), c)); b.append(d); e.append(b); } return e;
}
export function fillRaw(e, a) { e.className = 'rawi r-' + a.kind; e.replaceChildren(); if (a.kind === 'math') { try { e.innerHTML = mathml(parseIn(a.xml, C?.root).firstElementChild); } catch { e.textContent = a.show; } } else if (a.kind === 'comment') { e.title = a.f; e.append('\u{1F4AC}'); } else if (a.kind === 'field') { e.dataset.f = a.f; e.textContent = a.show || '1'; } else e.textContent = a.show || ''; }
setDom((n) => { const e = mk('span'); if (C) fillDraw(e, n.attrs, C); e._a = n.attrs; return { dom: e }; }, (n) => { const e = mk('span'); fillRaw(e, n.attrs); return { dom: e }; });

// ---------- how each cell of a table looks
const cellCss = new WeakMap();
/** [{pos (from the start of the table), css}] for every cell; kept while the table stays the same. */
export function cellsOf(t, c) { const had = cellCss.get(t); if (had?.look === c.look.tc) return had.l; const l = [], m = TableMap.get(t), done = new Set(); for (let i = 0; i < m.map.length; i++) { const p = m.map[i]; if (done.has(p)) continue; done.add(p); const n = t.nodeAt(p), r = m.findCell(p); if (n) l.push({ p, n, css: n.attrs.ghost ? 'border:0' : c.look.cell(t.attrs, n.attrs, r.top, r.left, r.bottom, r.right, m.height, m.width) }); } cellCss.set(t, { l, look: c.look.tc }); return l; }
export function tableCss(e, t, c) { const a = t.attrs, jc = a.jc || c.look.t(a.style || c.look.defT).jc; e.style.marginLeft = jc === 'center' || jc === 'right' || jc === 'end' ? 'auto' : a.ind !== null ? px(a.ind) - (c.compat14 ? 0 : 0) + 'px' : '0'; e.style.marginRight = jc === 'center' ? 'auto' : '0'; let w = 0; t.firstChild?.forEach((q) => { for (const v of q.attrs.colwidth || []) w += v || 100; }); e.style.width = w + 'px'; }
export function colsOf(t) { const g = mk('colgroup'); let ws = []; for (let i = 0; i < Math.min(t.childCount, 30); i++) { const l = []; let whole = true; t.child(i).forEach((q) => { for (let j = 0; j < q.attrs.colspan; j++) l.push(q.attrs.colwidth?.[j] || 100); if (q.attrs.rowspan > 1) whole = whole && i === 0; }); if (l.length > ws.length && whole) ws = l; if (i === 0 && l.length) ws = l; break; } for (const w of ws) { const c = mk('col'); c.style.width = w + 'px'; g.append(c); } return g; }

// ---------- pieces that only show: headers, footers, notes, text in shapes, pages to print
const S = DOMSerializer.fromSchema(schema);
export function still(doc, c) {
  return inFile(c, () => { const f = S.serializeFragment(doc.content); let i = 0; const walk = (node, el) => { let k = el.firstElementChild; node.forEach((n) => { if (n.isText || !k) return; const e = k; k = k.nextElementSibling; if (n.type.name === 'table') { dress(n, e, c); } else if (n.type.name === 'wrapb') walk(n, e); else if (n.type.name === 'p') label(n, e, c, i++); }); }; const box = mk('div'); box.append(f); walk(doc, box); const o = document.createDocumentFragment(); o.append(...box.childNodes); return o; });
  function dress(t, e, c) { e.prepend(colsOf(t)); tableCss(e, t, c); const css = new Map(cellsOf(t, c).map((q) => [q.n, q.css])), rows = [...e.querySelector('tbody').children]; t.forEach((r, _, y) => { const tds = [...rows[y].children]; r.forEach((q, _2, x) => { const td = tds[x]; td.style.cssText += css.get(q) || ''; let k = td.firstElementChild; q.forEach((n) => { const w = k; k = k?.nextElementSibling; if (n.type.name === 'table') dress(n, w, c); }); }); }); }
}
function label() { /* lists in headers and notes show without their numbers */ }

// ---------- tabs
/** Gives each tab in a paragraph its width: up to the next stop. */
export function setTabs(p, o, c, scale = 1) {
  const tabs = p.querySelectorAll('.tab'); if (!tabs.length) return; const all = (o.tabs || []).filter((t) => t.v !== 'clear' && t.v !== 'bar').map((t) => ({ ...t, x: px(t.pos) })), hang = (o.fi || 0) < 0 && o.il ? [{ x: px(o.il), v: 'left' }] : [], stops = [...all, ...hang].sort((a, b) => a.x - b.x), step = px(c.tabStop), cs = getComputedStyle(p), rtl = cs.direction === 'rtl';
  for (const t of tabs) { t.style.width = '0px'; t.className = 'tab'; } const box = p.getBoundingClientRect(), x0 = box.left + 0, width = box.width / scale; const X = (v) => (rtl ? (box.right - v) : (v - x0)) / scale;
  tabs.forEach((t, i) => {
    const r = t.getBoundingClientRect(), at = X(rtl ? r.right : r.left); let s = stops.find((q) => q.x > at + 0.5) || { x: (Math.floor((at + 0.5) / step) + 1) * step, v: 'left' }; if (s.x > width + 2 && s.v === 'left') s = { x: Math.min(s.x, Math.max(at + 1, width)), v: s.v };
    let w = s.x - at; if (s.v === 'right' || s.v === 'end' || s.v === 'center' || s.v === 'decimal') { const g = document.createRange(); g.setStartAfter(t); if (tabs[i + 1]) g.setEndBefore(tabs[i + 1]); else g.setEndAfter(p.lastChild); let rects = [...g.getClientRects()].filter((q) => q.width > 0 && Math.abs(q.top - r.top) < Math.max(24, r.height) * scale); const end = rects.length ? Math.max(...rects.map((q) => X(rtl ? q.left : q.right))) : at, len = Math.max(0, end - at); let part = len; if (s.v === 'center') part = len / 2; if (s.v === 'decimal') { const m = /[.,]\d*\D*$/.exec(g.toString()); part = m ? len * (g.toString().length - m[0].length) / Math.max(1, g.toString().length) : len; } w = Math.min(s.x, width) - at - part; }
    t.style.width = Math.max(1, w - 0.05) + 'px'; if (s.lead && s.lead !== 'none') t.classList.add('l-' + s.lead);
  });
}
void deep; void cls;
