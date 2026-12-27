// A workbook in memory: cells, styles, sheets, undo, and the values formulas give. Own work of Timidlly.
import { Evaluator, E, isErr, isMat, key, rowOf, colOf, colName, a1, MAXR, MAXC, Unsupported, Deep, shiftFormula, shiftSpan, translate, renameSheet, parseRange, quoteSheet, tokenize } from './formula.js';
import { F, show, isDate } from './functions.js';
import { DEFAULT_THEME, lighten } from '../color.js';
export { key, rowOf, colOf, colName, a1, parseRange, MAXR, MAXC };
export const PLAIN = Object.freeze({ font: 'Calibri', sz: 11, nf: 'General' });
export const W0 = 64, H0 = 20;
let sheetIds = 1;

export class Sheet {
  constructor(name) { this.uid = sheetIds++; this.name = name; this.cells = new Map(); this.rows = new Map(); this.cols = []; this.merges = []; this.objs = []; this.cf = []; this.dv = []; this.links = []; this.tables = []; this.freeze = { r: 0, c: 0 }; this.filter = null; this.zoom = 1; this.grid = true; this.tab = null; this.state = 'visible'; this.defW = W0; this.defH = H0; this.parts = {}; this.ops = []; this.maxR = 0; this.maxC = 0; }
  grow(r, c) { if (r >= this.maxR) this.maxR = r + 1; if (c >= this.maxC) this.maxC = c + 1; }
  measure() { let r = 0, c = 0; for (const k of this.cells.keys()) { const x = rowOf(k), y = colOf(k); if (x >= r) r = x + 1; if (y >= c) c = y + 1; } this.maxR = r; this.maxC = c; }
  cell(r, c) { return this.cells.get(key(r, c)); }
  colDef(c) { for (const d of this.cols) if (c >= d.min && c <= d.max) return d; return null; }
  colW(c) { const d = this.colDef(c); return d ? (d.hidden ? 0 : d.w ?? this.defW) : this.defW; }
  rowH(r) { const d = this.rows.get(r); return d ? (d.hidden || d.out ? 0 : d.h ?? d.auto ?? this.defH) : this.defH; }
  mergeAt(r, c) { for (const m of this.merges) if (r >= m.r1 && r <= m.r2 && c >= m.c1 && c <= m.c2) return m; return null; }
}
export const inside = (g, r, c) => r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2;

export class Book {
  constructor() {
    this.sheets = []; this.active = 0; this.styles = [PLAIN]; this.ids = new Map([[JSON.stringify(PLAIN), 0]]); this.names = []; this.theme = DEFAULT_THEME; this.pkg = null; this.undoList = []; this.redoList = []; this.tx = null; this.live = true; this.version = 0; this.kept = new Set(); this.onchange = () => {};
    const me = this; this.ev = new Evaluator({
      value: (s, r, c) => me.value(s, r, c), used: (s) => { me.spillAll(s); return [Math.max(s.maxR, s._sr || 0), Math.max(s.maxC, s._sc || 0)]; }, sheet: (n) => me.sheetBy(n), name: (n, s) => me.nameOf(n, s), memo: (s) => (s._memo ||= new Map()),
      table: (n, s, r, c) => { for (const q of me.sheets) for (const t of q.tables) if (n ? t.name.toLowerCase() === n.toLowerCase() : q === s && inside(t, r, c)) return { ...t, sheet: q, cols: t.cols.map((k) => k.name) }; return null; },
      spill: (s, r, c) => { me.spillAll(s); const v = s._spill?.get(key(r, c)); return v && v.dr === 0 && v.dc === 0 ? [v.h, v.w] : null; }, hidden: (s, r, all) => { const d = s.rows.get(r); return !!d && (d.out || (all && d.hidden)); }, isSubtotal: (s, r, c) => { const f = s.cell(r, c)?.f; return !!f && /^\s*(SUBTOTAL|AGGREGATE)\(/i.test(f); },
      formula: (s, r, c) => s.cell(r, c)?.f, sheetNumber: (s) => me.sheets.indexOf(s) + 1, sheetCount: () => me.sheets.length, between: (a, b) => { const i = me.sheets.indexOf(a), j = me.sheets.indexOf(b); return i < 0 || j < 0 ? null : me.sheets.slice(Math.min(i, j), Math.max(i, j) + 1); },
    }, F);
  }
  get sheet() { return this.sheets[this.active]; }
  sheetBy(n) { const l = String(n).toLowerCase(); return this.sheets.find((s) => s.name.toLowerCase() === l) || null; }
  nameOf(n, s) { const l = n.toLowerCase(), d = this.names.find((x) => x.local === s && x.name.toLowerCase() === l) || this.names.find((x) => !x.local && x.name.toLowerCase() === l); return d ? d.f : undefined; }

  // ---------- values
  /** Forgets worked-out values after a change. Only what is looked at is worked out again. */
  bump() { this.version++; this.live = true; for (const s of this.sheets) { s._v = null; s._memo = null; s._spill = null; } }
  value(s, r, c) {
    const k = key(r, c), q = s.cells.get(k); if (!q || (!q.f && q.v === null)) { if (s._hasArr === undefined) s._hasArr = [...s.cells.values()].some((x) => x.arr); if (s._hasArr) { this.spillAll(s); const p = s._spill.get(k); if (p && (p.dr || p.dc)) return p.m[p.dr]?.[p.dc] ?? null; } return null; }
    if (!q.f) return q.v; if (!this.live && q.v !== undefined) return q.v; if (q.arr) { this.spillAll(s); const p = s._spill?.get(k); if (p) return p.err || (p.m[0][0] ?? 0); }
    return this.work(s, k, q);
  }
  work(s, k, q) {
    const vals = (s._v ||= new Map()), had = vals.get(k); if (had !== undefined) { if (had === BUSY) return E.CIRC; return isMat(had) ? had[0][0] : had; }
    if (this.depth > 180) throw new Deep(s, k);
    vals.set(k, BUSY); this.depth = (this.depth || 0) + 1; let v;
    try { v = this.ev.run(q.f, s, rowOf(k), colOf(k), q.arr).v; if (v === E.CIRC && typeof q.v === 'number') v = q.v; }
    catch (e) { if (e instanceof Deep) { vals.delete(k); this.depth--; if (this.depth > 0) throw e; return this.unwind(e, s, k, q); } if (!(e instanceof Unsupported)) { vals.delete(k); this.depth--; throw e; } v = q.v !== undefined && q.v !== null ? q.v : E.NAME; this.kept.add(s.uid + ':' + k); }
    this.depth--; vals.set(k, v); return isMat(v) ? v[0][0] : v;
  }
  /** Very long chains, such as a running balance over thousands of rows, are worked out from their far end. */
  unwind(e, s, k, q) { const todo = [[s, k, q], [e.sheet, e.key, e.sheet.cells.get(e.key)]]; let n = 0; while (todo.length) { const [a, b, c] = todo[todo.length - 1]; try { this.depth = 1; this.work(a, b, c); todo.pop(); } catch (x) { if (!(x instanceof Deep) || n++ > 1e5) { this.depth = 0; throw x; } todo.push([x.sheet, x.key, x.sheet.cells.get(x.key)]); } } this.depth = 0; return this.work(s, k, q); }
  /** Places the results that fill more cells than their own. */
  spillAll(s) {
    if (s._spill) return; s._spill = new Map(); s._sr = s._sc = 0; if (s._hasArr === undefined) s._hasArr = [...s.cells.values()].some((x) => x.arr); if (!s._hasArr) return;
    for (const [k, q] of s.cells) if (q.arr) {
      const was = this.depth; this.depth = 0; const v0 = this.full(s, k, q); this.depth = was; const r = rowOf(k), c = colOf(k); if (!isMat(v0)) { continue; }
      const m = v0, h = m.length, w = m[0].length; let clash = r + h > MAXR || c + w > MAXC; for (let i = 0; i < h && !clash; i++) for (let j = 0; j < w; j++) if (i || j) { const o = s.cells.get(key(r + i, c + j)); if ((o && (o.f || o.v !== null)) || s._spill.has(key(r + i, c + j))) { clash = true; break; } }
      if (clash) { s._spill.set(k, { err: E.SPILL, dr: 0, dc: 0, h: 1, w: 1 }); continue; } for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) s._spill.set(key(r + i, c + j), { m, dr: i, dc: j, h, w }); s._sr = Math.max(s._sr, r + h); s._sc = Math.max(s._sc, c + w);
    }
  }
  full(s, k, q) { this.work(s, k, q); return s._v.get(k); }
  /** Checks a typed formula, and says whether it fills several cells. */
  tryFormula(f, s, r, c) { tokenize(f); const o = this.ev.run(f, s, r, c, true); return o.arr ? 1 : 0; }

  // ---------- styles
  style(o) { const c = {}; for (const k of Object.keys(o).sort()) if (o[k] !== undefined && o[k] !== null && o[k] !== false && o[k] !== '') c[k] = o[k]; if (!c.nf) c.nf = 'General'; if (!c.font) c.font = this.styles[0].font; if (!c.sz) c.sz = this.styles[0].sz; const j = JSON.stringify(c, Object.keys(c).sort().concat(['s', 'c'])); let i = this.ids.get(j); if (i === undefined) { i = this.styles.length; this.styles.push(Object.freeze(c)); this.ids.set(j, i); } return i; }
  styleId(s, r, c) { const q = s.cells.get(key(r, c)); if (q && q.s !== undefined) return q.s; const d = s.rows.get(r); if (d?.s) return d.s; const k = s.cols.length ? s.colDef(c) : null; return k?.s || 0; }
  styleOf(s, r, c) { return this.styles[this.styleId(s, r, c)] || this.styles[0]; }
  /** What a cell shows: {t: text, v: value, color: a color the number format asks for, or null} */
  text(s, r, c) { const v = this.value(s, r, c); return { v, t: this.format(v, this.styleOf(s, r, c).nf) }; }
  format(v, nf) { if (v === null || v === undefined) return ''; if (typeof v === 'string') return nf && nf !== 'General' && nf !== '@' && /@|;.*;.*;/.test(nf) ? show(nf, v) : v; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; if (isErr(v)) return v.message; return show(nf || 'General', v); }
  isDate(nf) { return isDate(nf); }

  // ---------- changes, each one undoable
  change(label, fn) {
    if (this.tx) return fn(); const t = (this.tx = { label, log: [], active: this.active }); let out;
    try { out = fn(); } catch (e) { this.tx = null; this.play(t.log, true); this.bump(); throw e; } this.tx = null;
    if (t.log.length) { t.after = this.active; this.undoList.push(t); if (this.undoList.length > 200) this.undoList.shift(); this.redoList = []; this.bump(); this.onchange(); } return out;
  }
  play(log, back) { const l = back ? [...log].reverse() : log; for (const e of l) { if (e.k !== undefined) { const v = back ? e.a : e.b; if (v === undefined) e.o.cells.delete(e.k); else { e.o.cells.set(e.k, v); e.o.grow(rowOf(e.k), colOf(e.k)); } e.o._hasArr = undefined; } else { e.o[e.p] = back ? e.a : e.b; if (e.p === 'cells') { e.o.measure(); e.o._hasArr = undefined; } } } }
  undo() { const t = this.undoList.pop(); if (!t) throw new Error('There is nothing to undo.'); this.play(t.log, true); this.redoList.push(t); this.active = Math.min(t.active, this.sheets.length - 1); this.bump(); this.onchange(); return t.label; }
  redo() { const t = this.redoList.pop(); if (!t) throw new Error('There is nothing to do again.'); this.play(t.log, false); this.undoList.push(t); this.active = Math.min(t.after, this.sheets.length - 1); this.bump(); this.onchange(); return t.label; }
  set(o, p, v) { if (o[p] === v) return; this.tx.log.push({ o, p, a: o[p], b: v }); o[p] = v; if (p === 'cells') { o.measure(); o._hasArr = undefined; } }
  put(s, r, c, v) { const k = key(r, c), a = s.cells.get(k); if (a === v) return; this.tx.log.push({ o: s, k, a, b: v }); if (v === undefined) s.cells.delete(k); else { s.cells.set(k, v); s.grow(r, c); } if (v?.arr || a?.arr) s._hasArr = undefined; }
  /** Puts in a value or formula and keeps the look. */
  setValue(s, r, c, v, more = {}) { const a = s.cells.get(key(r, c)), q = { v: v === undefined ? null : v }; const st = a?.s ?? (this.styleId(s, r, c) || undefined); if (st !== undefined) q.s = st; Object.assign(q, more); this.put(s, r, c, q.v === null && !q.f && q.s === undefined ? undefined : q); }
  setStyle(s, g, patch) {
    const memo = new Map(), next = (i) => { let n = memo.get(i); if (n === undefined) { const o = { ...this.styles[i] }; for (const k in patch) o[k] = typeof patch[k] === 'function' ? patch[k](o[k], o) : patch[k]; n = this.style(o); memo.set(i, n); } return n; };
    const allRows = g.r1 === 0 && g.r2 >= MAXR - 1, allCols = g.c1 === 0 && g.c2 >= MAXC - 1;
    if (allRows || allCols) {
      if (allRows) { for (let c = g.c1; c <= (allCols ? 0 : g.c2); c++) { const d = s.colDef(c); this.setCols(s, c, allCols ? MAXC - 1 : c, { s: next(d?.s || 0) }); } const m = new Map(s.rows); let ch = false; for (const [r, d] of m) if (d.s) { m.set(r, { ...d, s: next(d.s) }); ch = true; } if (ch && allCols) this.set(s, 'rows', m); } else { const m = new Map(s.rows); for (let r = g.r1; r <= g.r2; r++) m.set(r, { ...m.get(r), s: next(m.get(r)?.s || 0) }); this.set(s, 'rows', m); }
      for (const [k, q] of [...s.cells]) { const r = rowOf(k), c = colOf(k); if (inside(g, r, c) && q.s !== undefined) this.put(s, r, c, { ...q, s: next(q.s) }); } if (allRows && !allCols) for (const [r, d] of s.rows) if (d.s) for (let c = g.c1; c <= g.c2; c++) if (!s.cell(r, c)) this.put(s, r, c, { v: null, s: next(d.s) }); return;
    }
    if ((g.r2 - g.r1 + 1) * (g.c2 - g.c1 + 1) > 5e5) throw new Error('That is too many cells at once. Pick whole columns or rows instead.');
    for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const q = s.cells.get(key(r, c)); this.put(s, r, c, { ...(q || { v: null }), s: next(this.styleId(s, r, c)) }); }
  }
  setCols(s, a, b, patch) { const o = []; for (const d of s.cols) { if (d.max < a || d.min > b) { o.push(d); continue; } if (d.min < a) o.push({ ...d, max: a - 1 }); if (d.max > b) o.push({ ...d, min: b + 1 }); } const cuts = [a]; for (const d of s.cols) { if (d.min > a && d.min <= b) cuts.push(d.min); if (d.max >= a && d.max < b) cuts.push(d.max + 1); } cuts.sort((x, y) => x - y); [...new Set(cuts)].forEach((m, i, l) => { const d = s.colDef(m) || {}; o.push({ ...d, ...patch, min: m, max: (l[i + 1] ?? b + 1) - 1 }); }); this.set(s, 'cols', o.sort((x, y) => x.min - y.min)); }
  setRows(s, a, b, patch) { const m = new Map(s.rows); if (b - a > 2e5) b = Math.max(s.maxR, a); for (let r = a; r <= b; r++) m.set(r, { ...m.get(r), ...patch }); this.set(s, 'rows', m); }

  // ---------- rows, columns, sheets
  /** Puts in (n > 0) or takes out (n < 0) rows or columns, and moves everything that points at them. */
  shift(s, axis, at, n) {
    const row = axis === 'row'; if (n > 0 && (row ? s.maxR + n > MAXR : s.maxC + n > MAXC)) throw new Error('There is no room for that many.');
    const mv = (i) => (i < at ? i : n < 0 && i < at - n ? -1 : i + n), span = (g) => { const p = shiftSpan(row ? g.r1 : g.c1, row ? g.r2 : g.c2, at, n); if (!p) return null; const max = (row ? MAXR : MAXC) - 1; return row ? { ...g, r1: p[0], r2: Math.min(p[1], max) } : { ...g, c1: p[0], c2: Math.min(p[1], max) }; };
    const cells = new Map(); for (const [k, q] of s.cells) { const r = rowOf(k), c = colOf(k), i = mv(row ? r : c); if (i >= 0) cells.set(row ? key(i, c) : key(r, i), q); }
    if (n > 0 && at > 0) { const lim = row ? s.maxC : s.maxR; for (let j = 0; j < lim; j++) { const q = row ? s.cell(at - 1, j) : s.cell(j, at - 1); if (q?.s) for (let i = 0; i < Math.min(n, 1000); i++) cells.set(row ? key(at + i, j) : key(j, at + i), { v: null, s: q.s }); } }
    this.set(s, 'cells', cells);
    if (row) { const m = new Map(); for (const [r, d] of s.rows) { const i = mv(r); if (i >= 0) m.set(i, d); } this.set(s, 'rows', m); } else { const o = []; for (const d of s.cols) { const p = shiftSpan(d.min, d.max, at, n); if (p) o.push({ ...d, min: p[0], max: Math.min(p[1], MAXC - 1) }); } this.set(s, 'cols', o); if (n > 0) { const d = at > 0 && s.colDef(at - 1); if (d && d.w && !s.colDef(at)) this.setCols(s, at, at + n - 1, { w: d.w }); } }
    this.set(s, 'merges', s.merges.map(span).filter((m) => m && (m.r1 !== m.r2 || m.c1 !== m.c2))); const fx = (f, home) => (f ? shiftFormula(f, s.name, home, axis, at, n) : f);
    for (const q of this.sheets) {
      for (const [k, x] of [...q.cells]) if (x.f) { const f = fx(x.f, q.name); if (f !== x.f) this.put(q, rowOf(k), colOf(k), { ...x, f }); }
      for (const l of ['cf', 'dv']) if (q[l].length) this.set(q, l, q[l].map((d) => { const at2 = q === s ? d.at.map(span).filter(Boolean) : d.at; return at2.length ? { ...d, at: at2, rules: d.rules?.map((r) => ({ ...r, f: r.f?.map((f) => fx(f, q.name)) })), f1: fx(d.f1, q.name), f2: fx(d.f2, q.name) } : null; }).filter(Boolean));
      if (q.objs.some((o) => o.chart)) this.set(q, 'objs', q.objs.map((o) => { if (!o.chart) return o; const mvRef = (f) => (f ? fx(f, q.name) : f), series = o.chart.series.map((r) => ({ ...r, ref: mvRef(r.ref), nameRef: mvRef(r.nameRef), xRef: mvRef(r.xRef) })), catRef = mvRef(o.chart.catRef), same = catRef === o.chart.catRef && series.every((r, i) => r.ref === o.chart.series[i].ref && r.nameRef === o.chart.series[i].nameRef); return same ? o : { ...o, chart: { ...o.chart, catRef, series }, refsMoved: true }; }));
    }
    const names = this.names.map((d) => { const f = fx(d.f, d.local?.name || ''); return f === d.f ? d : { ...d, f }; }); if (names.some((d, i) => d !== this.names[i])) this.set(this, 'names', names);
    this.set(s, 'links', s.links.map(span).filter(Boolean)); if (s.filter) { const g = span(s.filter); this.set(s, 'filter', g && !(row && n < 0 && s.filter.r1 >= at && s.filter.r1 < at - n) ? { ...g, on: s.filter.on } : null); }
    const tables = []; for (const t of s.tables) { let g = span(t); if (!g || (row && t.head && n < 0 && t.r1 >= at && t.r1 < at - n)) { tables.push({ ...t, gone: true, r1: -1, r2: -1, c1: -1, c2: -1, cols: [] }); continue; } if (!row) { const cols = [...t.cols], i = at - t.c1; if (n > 0) { if (i > 0 && i < cols.length) cols.splice(i, 0, ...Array.from({ length: n }, (_, j) => ({ name: 'Column' + (cols.length + j + 1) }))); } else cols.splice(Math.max(0, i), Math.max(0, Math.min(t.cols.length, i - n) - Math.max(0, i))); g = { ...g, cols }; } tables.push(g); } this.set(s, 'tables', tables);
    this.set(s, 'objs', s.objs.map((o) => { const i = row ? o.r : o.c; if (o.fixed || i < at) return o; const j = n < 0 && i < at - n ? at : i + n; return { ...o, [row ? 'r' : 'c']: j, moved: true }; })); const f = s.freeze[row ? 'r' : 'c']; if (f > at) this.set(s, 'freeze', { ...s.freeze, [row ? 'r' : 'c']: Math.max(at, f + n) }); this.set(s, 'ops', [...s.ops, { axis, at, n }]);
  }
  freeName(base) { const auto = base === 'Sheet'; if (!auto && !this.sheetBy(base)) return base; let n = auto ? 1 : 2; const t = () => base + (auto ? '' : ' ') + n; while (this.sheetBy(t())) n++; return t(); }
  checkName(n, but) { n = String(n || '').trim(); if (!n || n.length > 31 || /[\\/?*[\]:]/.test(n) || /^'|'$/.test(n)) throw new Error('A sheet name has 1 to 31 letters, without \\ / ? * [ ] :'); const o = this.sheetBy(n); if (o && o !== but) throw new Error('There is already a sheet called ' + n + '.'); return n; }
  addSheet(name, at = this.sheets.length) { const s = new Sheet(name ? this.checkName(name) : this.freeName('Sheet')); const l = [...this.sheets]; l.splice(at, 0, s); this.set(this, 'sheets', l); this.active = at; return s; }
  removeSheet(s) { if (this.sheets.filter((q) => q.state === 'visible').length < 2 && s.state === 'visible') throw new Error('A workbook needs at least one sheet.'); const i = this.sheets.indexOf(s); this.set(this, 'sheets', this.sheets.filter((q) => q !== s)); this.set(this, 'names', this.names.filter((d) => d.local !== s)); if (this.active >= i && this.active > 0) this.active--; while (this.sheets[this.active].state !== 'visible') this.active = (this.active + 1) % this.sheets.length; }
  renameSheet(s, name) { name = this.checkName(name, s); const old = s.name; if (name === old) return; this.set(s, 'name', name); for (const q of this.sheets) { for (const [k, x] of [...q.cells]) if (x.f && x.f.toLowerCase().includes(old.toLowerCase())) { const f = renameSheet(x.f, old, name); if (f !== x.f) this.put(q, rowOf(k), colOf(k), { ...x, f }); } const re = (f) => (f ? renameSheet(f, old, name) : f); if (q.objs.some((o) => o.chart)) this.set(q, 'objs', q.objs.map((o) => (o.chart ? { ...o, refsMoved: true, chart: { ...o.chart, catRef: re(o.chart.catRef), series: o.chart.series.map((r) => ({ ...r, ref: re(r.ref), nameRef: re(r.nameRef) })) } } : o))); for (const l of ['cf', 'dv']) if (q[l].length) this.set(q, l, q[l].map((d) => ({ ...d, f1: re(d.f1), f2: re(d.f2), rules: d.rules?.map((r) => ({ ...r, f: r.f?.map(re) })) }))); } this.set(this, 'names', this.names.map((d) => ({ ...d, f: renameSheet(d.f, old, name) }))); }
  copySheet(s) { const n = new Sheet(this.freeName(s.name.slice(0, 26))); for (const p of ['cells', 'rows', 'cols', 'merges', 'cf', 'dv', 'links', 'freeze', 'zoom', 'grid', 'tab', 'defW', 'defH']) n[p] = p === 'cells' || p === 'rows' ? new Map(s[p]) : s[p]; n.cf = s.cf.map((d) => ({ ...d, rules: d.rules.map((r) => ({ ...r, xml: null })) })); n.dv = s.dv.map((d) => ({ ...d, xml: null })); n.objs = s.objs.filter((o) => o.chart || o.src).map((o) => ({ ...o, xml: null, isNew: true, chart: o.chart && { ...o.chart, part: null, catRef: o.chart.catRef && renameSheet(o.chart.catRef, s.name, n.name), series: o.chart.series.map((r) => ({ ...r, ref: r.ref && renameSheet(r.ref, s.name, n.name), nameRef: r.nameRef && renameSheet(r.nameRef, s.name, n.name) })) } })); n.measure(); const l = [...this.sheets], i = l.indexOf(s) + 1; l.splice(i, 0, n); this.set(this, 'sheets', l); this.active = i; return n; }

  // ---------- jobs on a range
  clear(s, g) { for (const [k, q] of [...s.cells]) { const r = rowOf(k), c = colOf(k); if (inside(g, r, c)) this.put(s, r, c, q.s !== undefined ? { v: null, s: q.s } : undefined); } }
  merge(s, g, on = true) { const hit = (m) => !(m.r2 < g.r1 || m.r1 > g.r2 || m.c2 < g.c1 || m.c1 > g.c2); const l = s.merges.filter((m) => !hit(m)); if (on && (g.r1 !== g.r2 || g.c1 !== g.c2)) { let first = null; for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const q = s.cell(r, c); if (q && (q.f || q.v !== null)) { if (!first) first = q; if (r !== g.r1 || c !== g.c1) this.put(s, r, c, q.s !== undefined ? { v: null, s: q.s } : undefined); } } if (first) this.put(s, g.r1, g.c1, { ...first, s: s.cell(g.r1, g.c1)?.s ?? first.s }); l.push({ r1: g.r1, c1: g.c1, r2: g.r2, c2: g.c2 }); } this.set(s, 'merges', l); }
  /** Copies cells to another place and moves the formulas along. */
  copyCells(from, g, to, r0, c0, opt = {}) { const list = []; for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) list.push([r - g.r1, c - g.c1, from.cell(r, c), this.styleId(from, r, c), opt.values ? this.value(from, r, c) : null]); for (const [i, j, q, st, v] of list) { const r = r0 + i, c = c0 + j; if (r >= MAXR || c >= MAXC) continue; const o = opt.values ? { v } : q ? { ...q } : { v: null }; if (o.f) o.f = translate(o.f, r - g.r1 - i, c - g.c1 - j); if (opt.values) o.s = to.cell(r, c)?.s; else o.s = st; if (opt.looks) { const t = to.cell(r, c); this.put(to, r, c, { ...(t || { v: null }), s: st }); continue; } if (o.s === undefined || o.s === 0) delete o.s; this.put(to, r, c, o.v === null && !o.f && o.s === undefined ? undefined : o); } }
  sort(s, g, keys, head) { const r1 = g.r1 + (head ? 1 : 0), rows = []; if (s.merges.some((m) => !(m.r2 < r1 || m.r1 > g.r2 || m.c2 < g.c1 || m.c1 > g.c2))) throw new Error('Take joined cells apart before you sort.'); for (let r = r1; r <= g.r2; r++) rows.push(r); const val = (r, c) => this.value(s, r, c), rank = (v) => (v === null || v === '' ? 9 : typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : typeof v === 'boolean' ? 3 : 4), col = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }); const data = rows.map((r) => ({ r, k: keys.map(([c]) => val(r, c)) })); data.sort((p, q) => { for (let i = 0; i < keys.length; i++) { const a = p.k[i], b = q.k[i], x = rank(a), y = rank(b), d = keys[i][1] ? -1 : 1; if (x === 9 || y === 9) { if (x !== y) return x - y; continue; } if (x !== y) return (x - y) * d; const n = x === 2 ? col.compare(a, b) : x === 4 ? 0 : a - b; if (n) return n * d; } return p.r - q.r; }); const src = data.map((d) => Array.from({ length: g.c2 - g.c1 + 1 }, (_, i) => s.cell(d.r, g.c1 + i))); data.forEach((d, i) => { const r = r1 + i; src[i].forEach((q, j) => this.put(s, r, g.c1 + j, q && q.f ? { ...q, f: translate(q.f, r - d.r, 0) } : q)); }); }
  /** Like used, without the rows at the end whose formulas show nothing. */
  shown(s) { const u = this.used(s); if (!u) return null; let r = -1, c = -1; for (const [k, q] of s.cells) if (q.f || q.v !== null) { const y = rowOf(k), x = colOf(k); if (y <= r && x <= c) continue; const v = this.value(s, y, x); if (v !== null && v !== '') { r = Math.max(r, y); c = Math.max(c, x); } } return { r1: 0, c1: 0, r2: Math.max(0, r, (s._sr || 0) - 1), c2: Math.max(0, c, (s._sc || 0) - 1) }; }
  used(s) { this.spillAll(s); let r = -1, c = -1; for (const [k, q] of s.cells) if (q.f || q.v !== null) { r = Math.max(r, rowOf(k)); c = Math.max(c, colOf(k)); } r = Math.max(r, (s._sr || 0) - 1); c = Math.max(c, (s._sc || 0) - 1); return r < 0 ? null : { r1: 0, c1: 0, r2: r, c2: c }; }
  /** The block of filled cells around a place, as Ctrl+A picks it. */
  region(s, r, c) { const has = (i, j) => { if (i < 0 || j < 0) return false; const v = this.value(s, i, j); return v !== null && v !== ''; }; const g = { r1: r, r2: r, c1: c, c2: c }; for (let go = true; go;) { go = false; const row = (i) => { for (let j = Math.max(0, g.c1 - 1); j <= g.c2 + 1; j++) if (has(i, j)) return true; return false; }, col = (j) => { for (let i = Math.max(0, g.r1 - 1); i <= g.r2 + 1; i++) if (has(i, j)) return true; return false; }; if (g.r1 > 0 && row(g.r1 - 1)) { g.r1--; go = true; } if (row(g.r2 + 1)) { g.r2++; go = true; } if (g.c1 > 0 && col(g.c1 - 1)) { g.c1--; go = true; } if (col(g.c2 + 1)) { g.c2++; go = true; } } return g; }
  tableStyle(t, r, c) { const m = /(Light|Medium|Dark)(\d+)/.exec(t.style || ''); if (!m) return null; const n = (+m[2] - 1) % 7, base = n === 0 ? this.theme.colors.dk1 : this.theme.colors['accent' + n], head = t.head && r === t.r1, tot = t.totals && r === t.r2, odd = (r - t.r1 - (t.head ? 1 : 0)) % 2 === 0; if (m[1] === 'Light') return head || tot ? { b: 1, line: base } : t.band && odd ? { fill: lighten(base, 0.8) } : null; if (head) return { fill: base, color: 'FFFFFF', b: 1 }; if (tot) return { b: 1, line: base }; return t.band && odd ? { fill: lighten(base, 0.8), line: lighten(base, 0.4) } : { line: lighten(base, 0.4) }; }
}
const BUSY = Symbol('busy');
export { quoteSheet };
