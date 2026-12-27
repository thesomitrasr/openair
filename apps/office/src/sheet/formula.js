// The formula language: reads formulas, moves their cells when rows and columns move, and works them out. Own work of Timidlly.
export const MAXR = 1048576, MAXC = 16384;
const err = (c) => Object.assign(new Error(c), { code: c });
export const E = { NULL: err('#NULL!'), DIV: err('#DIV/0!'), VALUE: err('#VALUE!'), REF: err('#REF!'), NAME: err('#NAME?'), NUM: err('#NUM!'), NA: err('#N/A'), SPILL: err('#SPILL!'), CALC: err('#CALC!'), CIRC: err('#CIRC!') };
const BY = Object.fromEntries(Object.values(E).map((e) => [e.message, e]));
export const errorOf = (s) => BY[s] || (String(s).startsWith('#') ? E.VALUE : E.VALUE);
export const isErr = (v) => v instanceof Error;
export class Unsupported extends Error {}
export class Deep extends Error { constructor(s, k) { super('deep'); this.sheet = s; this.key = k; } }

// ---------- names of columns and cells
export const colName = (c) => { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
export const colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
export const key = (r, c) => r * MAXC + c, rowOf = (k) => Math.floor(k / MAXC), colOf = (k) => k % MAXC;
export const a1 = (r, c) => colName(c) + (r + 1);
export const rangeName = (g) => (g.r1 === 0 && g.r2 === MAXR - 1 ? colName(g.c1) + ':' + colName(g.c2) : g.c1 === 0 && g.c2 === MAXC - 1 ? (g.r1 + 1) + ':' + (g.r2 + 1) : a1(g.r1, g.c1) + (g.r1 === g.r2 && g.c1 === g.c2 ? '' : ':' + a1(g.r2, g.c2)));
const order = (g) => ({ r1: Math.min(g.r1, g.r2), c1: Math.min(g.c1, g.c2), r2: Math.max(g.r1, g.r2), c2: Math.max(g.c1, g.c2) });
/** "B2:C9", "A:A", "3:4" or "Sheet 2!B2" as numbers. */
export function parseRange(s) {
  s = String(s || '').trim(); let sheet = null; const b = s.lastIndexOf('!'); if (b >= 0) { sheet = s.slice(0, b).replace(/^'|'$/g, '').replace(/''/g, "'"); s = s.slice(b + 1); }
  s = s.replace(/\$/g, ''); let m;
  if ((m = /^([A-Za-z]{1,3})(\d{1,7})(?::([A-Za-z]{1,3})(\d{1,7}))?$/.exec(s))) { const g = order({ r1: m[2] - 1, c1: colIndex(m[1]), r2: (m[4] || m[2]) - 1, c2: colIndex(m[3] || m[1]) }); if (g.r1 < 0 || g.r2 >= MAXR || g.c2 >= MAXC) return null; return { sheet, ...g }; }
  if ((m = /^([A-Za-z]{1,3}):([A-Za-z]{1,3})$/.exec(s))) return { sheet, ...order({ r1: 0, r2: MAXR - 1, c1: colIndex(m[1]), c2: colIndex(m[2]) }) };
  if ((m = /^(\d{1,7}):(\d{1,7})$/.exec(s))) return { sheet, ...order({ r1: m[1] - 1, r2: m[2] - 1, c1: 0, c2: MAXC - 1 }) };
  return null;
}
export const quoteSheet = (n) => (/^[A-Za-z_\u00A1-\uFFFF][\w.\u00A1-\uFFFF]*$/.test(n) && !/^[A-Za-z]{1,3}\d+$/.test(n) && !/^(R\d*C?\d*|C\d*)$/i.test(n) ? n : "'" + n.replace(/'/g, "''") + "'");

// ---------- words of a formula
const SHEET = String.raw`(?:'(?:[^']|'')+'|(?:\[[^\]]+\])?[A-Za-z_\u00A1-\uFFFF][\w.\u00A1-\uFFFF]*(?::[A-Za-z_\u00A1-\uFFFF][\w.\u00A1-\uFFFF]*)?)!`, CELL = String.raw`\$?[A-Za-z]{1,3}\$?[1-9]\d{0,6}`;
const RX = {
  ws: /[ \t\r\n\u00A0]+/y, num: /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y, str: /"(?:[^"]|"")*"/y, err: /#(?:NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|SPILL!|CALC!|GETTING_DATA)/iy,
  ref: new RegExp(`(${SHEET})?(?:(${CELL})(?::(${CELL}))?|(\\$?[A-Za-z]{1,3}):(\\$?[A-Za-z]{1,3})|(\\$?\\d{1,7}):(\\$?\\d{1,7}))(?![\\w.(\\u00A1-\\uFFFF!\\[])`, 'y'),
  refErr: new RegExp(`(${SHEET})#REF!`, 'y'), sheet: new RegExp(SHEET, 'y'),
  fn: /[A-Za-z_\u00A1-\uFFFF\\][\w.\u00A1-\uFFFF]*(?=\()/y, name: /[A-Za-z_\u00A1-\uFFFF\\][\w.\u00A1-\uFFFF\\?]*/y, op: /<>|<=|>=|[-+*/^&=<>%@:#]/y, p: /[(){},;]/y,
};
const cellPart = (s) => { const m = /^(\$?)([A-Za-z]+)(\$?)(\d+)$/.exec(s); return { ac: !!m[1], c: colIndex(m[2]), ar: !!m[3], r: m[4] - 1 }; };
export function tokenize(f) {
  const o = []; let i = 0;
  const take = (rx) => { rx.lastIndex = i; const m = rx.exec(f); if (m) i = rx.lastIndex; return m; };
  while (i < f.length) {
    let m; const from = i, add = (t, x) => o.push({ t, s: f.slice(from, i), ...x });
    if ((m = take(RX.ws))) { add('ws'); continue; } if ((m = take(RX.str))) { add('str', { v: m[0].slice(1, -1).replace(/""/g, '"') }); continue; }
    if ((m = take(RX.refErr))) { add('err', { v: E.REF }); continue; }
    if ((m = take(RX.ref))) {
      const sheet = m[1] ? m[1].slice(0, -1).replace(/^'|'$/g, '').replace(/''/g, "'") : null; let g;
      if (m[2]) { const a = cellPart(m[2]), b = m[3] ? cellPart(m[3]) : null; g = { kind: b ? 'range' : 'cell', a, b }; if (a.c >= MAXC || a.r >= MAXR) { i = from; m = take(RX.name); add('name'); continue; } }
      else if (m[4]) g = { kind: 'cols', a: { ac: m[4][0] === '$', c: colIndex(m[4].replace('$', '')) }, b: { ac: m[5][0] === '$', c: colIndex(m[5].replace('$', '')) } };
      else g = { kind: 'rows', a: { ar: m[6][0] === '$', r: m[6].replace('$', '') - 1 }, b: { ar: m[7][0] === '$', r: m[7].replace('$', '') - 1 } };
      add('ref', { sheet, pre: m[1] || '', ...g }); continue;
    }
    if ((m = take(RX.num))) { add('num', { v: parseFloat(m[0]) }); continue; } if ((m = take(RX.err))) { add('err', { v: BY[m[0].toUpperCase()] || E.NA }); continue; }
    if ((m = take(RX.fn))) { add('fn', { v: m[0].toUpperCase().replace(/^(_XLFN\.|_XLWS\.|_XLUDF\.)+/, '') }); continue; }
    if ((m = take(RX.sheet))) { const s = m[0]; if ((m = take(RX.name))) { add('name', { v: m[0], sheet: s.slice(0, -1).replace(/^'|'$/g, '') }); continue; } throw new Unsupported('reference'); }
    if ((m = take(RX.name)) || f[i] === '[') {
      if (f[i] === '[') { let d = 0, j = i; for (; j < f.length; j++) { if (f[j] === "'") { j++; continue; } if (f[j] === '[') d++; if (f[j] === ']' && !--d) break; } if (d) throw new Unsupported('bracket'); const inner = f.slice(i + 1, j); i = j + 1; add('struct', { table: m ? m[0] : null, v: inner }); continue; }
      const u = m[0].toUpperCase(); if (u === 'TRUE' || u === 'FALSE') add('bool', { v: u === 'TRUE' }); else add('name', { v: m[0].replace(/^_xlpm\./i, '') }); continue;
    }
    if (take(RX.op)) { add('op'); continue; } if (take(RX.p)) { add(f[from]); continue; }
    throw new Unsupported('I can\'t read "' + f.slice(i, i + 12) + '" in this formula.');
  }
  return o;
}
const cellText = (p) => (p.ac ? '$' : '') + colName(p.c) + (p.ar ? '$' : '') + (p.r + 1);
export function refText(t) { return t.pre + (t.kind === 'cell' ? cellText(t.a) : t.kind === 'range' ? cellText(t.a) + ':' + cellText(t.b) : t.kind === 'cols' ? (t.a.ac ? '$' : '') + colName(t.a.c) + ':' + (t.b.ac ? '$' : '') + colName(t.b.c) : (t.a.ar ? '$' : '') + (t.a.r + 1) + ':' + (t.b.ar ? '$' : '') + (t.b.r + 1)); }
/** Rewrites every cell in a formula with fn(token) -> token, null for #REF!, or undefined to keep it. */
export function mapRefs(f, fn) {
  let ts; try { ts = tokenize(f); } catch { return f; }
  return ts.map((t) => { if (t.t !== 'ref') return t.s; const n = fn(t); return n === undefined ? t.s : n === null ? t.pre + '#REF!' : refText(n); }).join('');
}
/** The formula as it reads when copied dr rows down and dc columns right. */
export const translate = (f, dr, dc) => (!dr && !dc ? f : mapRefs(f, (t) => {
  const mv = (p) => { const q = { ...p }; if ('r' in p && !p.ar) q.r += dr; if ('c' in p && !p.ac) q.c += dc; return q; }, a = mv(t.a), b = t.b && mv(t.b);
  for (const p of [a, b]) if (p && (p.r < 0 || p.r >= MAXR || p.c < 0 || p.c >= MAXC)) return null; return { ...t, a, b };
}));
/** Rows or columns put in (n > 0) or taken out (n < 0) at a place: where does a span go? null when it is gone. */
export function shiftSpan(a, b, at, n) {
  if (n > 0) return [a >= at ? a + n : a, b >= at ? b + n : b]; const end = at - n - 1; if (a >= at && b <= end) return null;
  return [a > end ? a + n : a >= at ? at : a, b > end ? b + n : b >= at ? at - 1 : b];
}
export function shiftFormula(f, onSheet, home, axis, at, n) {
  const k = axis === 'row' ? 'r' : 'c', max = axis === 'row' ? MAXR : MAXC;
  return mapRefs(f, (t) => {
    if ((t.sheet || home).toLowerCase() !== onSheet.toLowerCase() || !(k in t.a)) return undefined; const x = t.a[k], y = t.b ? t.b[k] : x; if (t.b && Math.min(x, y) === 0 && Math.max(x, y) === max - 1) return undefined;
    const s = shiftSpan(Math.min(x, y), Math.max(x, y), at, n); if (!s || s[1] >= max) return null; return { ...t, a: { ...t.a, [k]: x <= y ? s[0] : s[1] }, b: t.b && { ...t.b, [k]: x <= y ? s[1] : s[0] } };
  });
}
export const renameSheet = (f, from, to) => { let ts; try { ts = tokenize(f); } catch { return f; } return ts.map((t) => ((t.t === 'ref' || t.t === 'name') && t.sheet && t.sheet.toLowerCase() === from.toLowerCase() ? quoteSheet(to) + '!' + t.s.slice(t.s.lastIndexOf('!') + 1) : t.s)).join(''); };

// ---------- grammar
const cache = new Map();
export function compile(f) { let a = cache.get(f); if (a === undefined) { try { a = parseTokens(tokenize(f)); } catch (e) { if (!(e instanceof Unsupported)) throw e; a = e; } if (cache.size > 60000) cache.clear(); cache.set(f, a); } if (a instanceof Unsupported) throw a; return a; }
function parseTokens(ts) {
  ts = ts.filter((t) => t.t !== 'ws'); let i = 0; const peek = () => ts[i], isOp = (...l) => ts[i] && ts[i].t === 'op' && l.includes(ts[i].s), bad = () => { throw new Unsupported(i >= ts.length ? 'The formula is not finished.' : 'I can\'t read this formula at "' + ts[i].s.slice(0, 20) + '".'); };
  const bin = (next, ...ops) => { let l = next(); while (isOp(...ops)) { const o = ts[i++].s; l = { k: 'bin', o, l, r: next() }; } return l; };
  const cmp = () => bin(cat, '=', '<>', '<', '>', '<=', '>='), cat = () => bin(add, '&'), add = () => bin(mul, '+', '-'), mul = () => bin(pow, '*', '/'), pow = () => bin(unary, '^');
  const unary = () => { if (isOp('-', '+')) { const o = ts[i++].s, x = unary(); return o === '-' ? { k: 'neg', x } : { k: 'pos', x }; } if (isOp('@')) { i++; return { k: 'at', x: unary() }; } return post(); };
  const post = () => { let x = rng(); for (;;) { if (isOp('%')) { i++; x = { k: 'pct', x }; } else if (isOp('#')) { i++; x = { k: 'spill', x }; } else return x; } };
  const rng = () => { let x = prim(); while (isOp(':')) { i++; x = { k: 'rng', l: x, r: prim() }; } return x; };
  const prim = () => {
    const t = ts[i++]; if (!t) { i--; bad(); }
    if (t.t === 'num' || t.t === 'str' || t.t === 'bool') return { k: 'val', v: t.v }; if (t.t === 'err') return { k: 'val', v: t.v };
    if (t.t === 'ref') { if ((t.sheet || '').includes('[')) throw new Unsupported('another file'); const { a, b } = t, g = t.kind === 'cell' ? { r1: a.r, c1: a.c, r2: a.r, c2: a.c } : t.kind === 'range' ? order({ r1: a.r, c1: a.c, r2: b.r, c2: b.c }) : t.kind === 'cols' ? order({ r1: 0, r2: MAXR - 1, c1: a.c, c2: b.c }) : order({ r1: a.r, r2: b.r, c1: 0, c2: MAXC - 1 }); return { k: 'ref', sheet: t.sheet, ...g }; }
    if (t.t === 'name' && (t.sheet || '').includes('[')) throw new Unsupported('another file'); if (t.t === 'name') return { k: 'name', v: t.v || t.s, sheet: t.sheet }; if (t.t === 'struct') return { k: 'struct', table: t.table, v: t.v };
    if (t.t === 'fn') { i++; const args = []; if (peek()?.t === ')') { i++; return { k: 'fn', n: t.v, args }; } for (;;) { if (peek()?.t === ',' || peek()?.t === ';' || peek()?.t === ')') args.push({ k: 'none' }); else args.push(cmp()); const q = ts[i++]; if (!q) { i--; bad(); } if (q.t === ')') break; if (q.t !== ',' && q.t !== ';') { i--; bad(); } } let f = { k: 'fn', n: t.v, args }; while (peek()?.t === '(') { i++; const more = []; if (peek()?.t === ')') i++; else for (;;) { more.push(cmp()); const q = ts[i++]; if (!q) { i--; bad(); } if (q.t === ')') break; } f = { k: 'call', f, args: more }; } return f; }
    if (t.t === '(') { const x = cmp(); if (peek()?.t === ',') { const l = [x]; while (peek()?.t === ',') { i++; l.push(cmp()); } if (ts[i++]?.t !== ')') { i--; bad(); } return { k: 'union', l }; } if (ts[i++]?.t !== ')') { i--; bad(); } return { k: 'par', x }; }
    if (t.t === '{') { const rows = [[]]; for (;;) { let s = 1; if (isOp('-', '+')) s = ts[i++].s === '-' ? -1 : 1; const v = ts[i++]; if (!v || !['num', 'str', 'bool', 'err'].includes(v.t)) { i--; bad(); } rows[rows.length - 1].push(v.t === 'num' ? s * v.v : v.v); const q = ts[i++]; if (q?.t === '}') break; if (q?.t === ';') rows.push([]); else if (q?.t !== ',') { i--; bad(); } } return { k: 'val', v: rows }; }
    i--; return bad();
  };
  const x = cmp(); if (i < ts.length) bad(); return x;
}

// ---------- values
export class Ref { constructor(sheet, r1, c1, r2, c2) { this.sheet = sheet; this.r1 = r1; this.c1 = c1; this.r2 = r2; this.c2 = c2; } get one() { return this.r1 === this.r2 && this.c1 === this.c2; } }
export class Fn { constructor(names, body, env) { this.names = names; this.body = body; this.env = env; } }
const NUMTEXT = /^\s*[-+]?(\d[\d,]*\.?\d*|\.\d+)(e[-+]?\d+)?\s*%?\s*$/i;
let textToNumber = (s) => { if (!NUMTEXT.test(s)) return null; const p = s.includes('%'), n = parseFloat(s.replace(/,/g, '')); return p ? n / 100 : n; };
export const setTextToNumber = (f) => { const base = textToNumber; textToNumber = (s) => { const n = base(s); return n === null ? f(s) : n; }; };
export function toNum(v) { if (typeof v === 'number') return v; if (v === null || v === undefined) return 0; if (v === true) return 1; if (v === false) return 0; if (isErr(v)) throw v; if (typeof v === 'string') { const n = textToNumber(v); if (n === null || Number.isNaN(n)) throw E.VALUE; return n; } throw E.VALUE; }
export const generalText = (n) => { if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n === 0 ? 0 : n); const a = Math.abs(n); if (a >= 1e15 || a < 1e-9) return n.toPrecision(15).replace(/\.?0+(e|$)/, '$1').replace(/e([+-])(\d)$/, 'E$10$2').replace('e', 'E'); return String(+n.toPrecision(15)); };
export function toText(v) { if (typeof v === 'string') return v; if (v === null || v === undefined) return ''; if (v === true) return 'TRUE'; if (v === false) return 'FALSE'; if (isErr(v)) throw v; return generalText(v); }
export function toBool(v) { if (typeof v === 'boolean') return v; if (typeof v === 'number') return v !== 0; if (v === null || v === undefined) return false; if (isErr(v)) throw v; if (/^true$/i.test(v)) return true; if (/^false$/i.test(v)) return false; throw E.VALUE; }
const rank = (v) => (typeof v === 'number' ? 1 : typeof v === 'string' ? 2 : typeof v === 'boolean' ? 3 : 0);
const coll = new Intl.Collator('en', { sensitivity: 'accent' });
export function compare(a, b) { if (a === null || a === undefined) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0; if (b === null || b === undefined) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0; const x = rank(a), y = rank(b); if (x !== y) return x - y; if (x === 2) { const p = a.toLowerCase(), q = b.toLowerCase(); return p === q ? 0 : coll.compare(p, q) || (p < q ? -1 : 1); } return a === b ? 0 : a < b ? -1 : 1; }
const near = (n) => (n !== 0 && Math.abs(n) < 1e-10 ? n : n);
function op2(o, a, b) {
  if (isErr(a)) throw a; if (isErr(b)) throw b; if (o === '&') return toText(a) + toText(b);
  if (/[=<>]/.test(o)) { const c = compare(a, b); return o === '=' ? c === 0 : o === '<>' ? c !== 0 : o === '<' ? c < 0 : o === '>' ? c > 0 : o === '<=' ? c <= 0 : c >= 0; }
  const x = toNum(a), y = toNum(b); let v;
  if (o === '+' || o === '-') { v = o === '+' ? x + y : x - y; if (v !== 0 && Math.abs(v) < Math.abs(x) * 1e-15 * 4) v = 0; } // the spreadsheet rule: 0.1+0.2-0.3 is 0
  else if (o === '*') v = x * y; else if (o === '/') { if (y === 0) throw E.DIV; v = x / y; } else { if (x === 0 && y === 0) throw E.NUM; if (x === 0 && y < 0) throw E.DIV; v = x ** y; }
  if (!Number.isFinite(v)) throw E.NUM; return near(v);
}
export const safe = (f) => { try { return f(); } catch (e) { if (isErr(e) && e.code) return e; throw e; } };
export const isMat = Array.isArray;
export function broadcast(fn, ...xs) {
  if (!xs.some(isMat)) return fn(...xs); const R = Math.max(...xs.map((x) => (isMat(x) ? x.length : 1))), C = Math.max(...xs.map((x) => (isMat(x) ? x[0].length : 1))), o = [];
  for (let r = 0; r < R; r++) { const l = []; for (let c = 0; c < C; c++) l.push(safe(() => fn(...xs.map((x) => { if (!isMat(x)) return x; const q = x[x.length === 1 ? 0 : r]; if (!q) return E.NA; const v = q[q.length === 1 ? 0 : c]; return v === undefined ? E.NA : v; })))); o.push(l); } return o;
}

/** Works out formulas. host gives: value(sheet, r, c), used(sheet) -> [rows, columns], sheet(name), name(name, sheet), table(name, sheet, r, c) */
export class Evaluator {
  constructor(host, fns) { this.host = host; this.fns = fns; }
  run(f, sheet, r, c, arr) {
    const x = { ev: this, host: this.host, sheet, r, c, env: null, used: false };
    try { let v = this.val(compile(f), x, !!arr); if (v instanceof Fn) v = E.CALC; if (isMat(v) && v.length === 1 && v[0].length === 1) v = v[0][0]; if (isMat(v) && !v.length) v = E.CALC; if (!isMat(v) && (v === null || v === undefined)) v = 0; if (typeof v === 'number' && !Number.isFinite(v)) v = E.NUM; return { v, arr: x.used || isMat(v) }; }
    catch (e) { if (e instanceof Unsupported || e instanceof Deep) throw e; if (isErr(e) && e.code) return { v: e, arr: x.used }; if (e instanceof RangeError) return { v: E.NUM, arr: false }; throw e; }
  }
  clip(ref) { const [R, C] = this.host.used(ref.sheet); return new Ref(ref.sheet, ref.r1, ref.c1, Math.min(ref.r2, Math.max(R - 1, ref.r1)), Math.min(ref.c2, Math.max(C - 1, ref.c1))); }
  mat(ref) { const g = this.clip(ref); if ((g.r2 - g.r1 + 1) * (g.c2 - g.c1 + 1) > 4e6) throw E.NUM; const o = []; for (let r = g.r1; r <= g.r2; r++) { const l = []; for (let c = g.c1; c <= g.c2; c++) l.push(this.host.value(g.sheet, r, c)); o.push(l); } return o; }
  /** A node's value: one value, a table of values (when arr), never a Ref. */
  val(n, x, arr) { const v = this.node(n, x, arr); return v instanceof Ref ? this.deref(v, x, arr) : v; }
  deref(v, x, arr) {
    if (v.one) return this.host.value(v.sheet, v.r1, v.c1); if (arr) { x.used = true; return this.mat(v); }
    // an older formula that names a range where one value belongs takes the cell in its own row or column
    if (v.c1 === v.c2 && x.r >= v.r1 && x.r <= v.r2) return this.host.value(v.sheet, x.r, v.c1); if (v.r1 === v.r2 && x.c >= v.c1 && x.c <= v.c2) return this.host.value(v.sheet, v.r1, x.c); throw E.VALUE;
  }
  ref(n, x) { const v = this.node(n, x, false); if (v instanceof Ref) return v; if (isErr(v)) throw v; throw E.VALUE; }
  node(n, x, arr) {
    switch (n.k) {
      case 'val': return n.v; case 'none': return null; case 'par': return this.node(n.x, x, arr);
      case 'ref': { if (n.sheet !== null && n.sheet.includes(':')) return this.many(n); const s = n.sheet === null ? x.sheet : this.host.sheet(n.sheet); if (!s) throw E.REF; return new Ref(s, n.r1, n.c1, n.r2, n.c2); }
      case 'bin': { const a = this.val(n.l, x, arr), b = this.val(n.r, x, arr); return isMat(a) || isMat(b) ? broadcast((p, q) => op2(n.o, p, q), a, b) : op2(n.o, a, b); }
      case 'neg': { const a = this.val(n.x, x, arr); return broadcast((v) => 0 - toNum(v), a); } case 'pos': return this.val(n.x, x, arr); case 'pct': return broadcast((v) => toNum(v) / 100, this.val(n.x, x, arr));
      case 'at': { const v = this.node(n.x, x, false); return v instanceof Ref ? this.deref(v, x, false) : isMat(v) ? v[0][0] : v; }
      case 'rng': { const a = this.ref(n.l, x), b = this.ref(n.r, x); if (a.sheet !== b.sheet) throw E.VALUE; return new Ref(a.sheet, Math.min(a.r1, b.r1), Math.min(a.c1, b.c1), Math.max(a.r2, b.r2), Math.max(a.c2, b.c2)); }
      case 'spill': { const a = this.ref(n.x, x), s = this.host.spill(a.sheet, a.r1, a.c1); if (!s) throw E.REF; return new Ref(a.sheet, a.r1, a.c1, a.r1 + s[0] - 1, a.c1 + s[1] - 1); }
      case 'union': return n.l.flatMap((q) => { const v = this.val(q, x, true); return isMat(v) ? v : [[v]]; });
      case 'name': { for (let e = x.env; e; e = e.up) if (n.v.toUpperCase() in e.v) return e.v[n.v.toUpperCase()]; const d = this.host.name(n.v, n.sheet ? this.host.sheet(n.sheet) || x.sheet : x.sheet); if (d === undefined) throw E.NAME; return this.node(compile(d), { ...x, env: null }, arr); }
      case 'struct': return this.struct(n, x);
      case 'call': { const f = this.node(n.f, x, arr); if (!(f instanceof Fn)) throw E.VALUE; return this.apply(f, n.args.map((a) => this.node(a, x, arr)), x); }
      case 'fn': {
        const f = this.fns[n.n]; if (f) return f(n.args, x, arr, this);
        for (let e = x.env; e; e = e.up) if (e.v[n.n] instanceof Fn) return this.apply(e.v[n.n], n.args.map((a) => this.node(a, x, arr)), x);
        const d = this.host.name(n.n, x.sheet); if (d !== undefined) { const l = this.node(compile(d), { ...x, env: null }, arr); if (l instanceof Fn) return this.apply(l, n.args.map((a) => this.node(a, x, arr)), x); }
        throw new Unsupported('I don\'t know the function ' + n.n + '.');
      }
      default: throw new Unsupported(n.k);
    }
  }
  /** Sheet1:Sheet3!A1, the same cells on several sheets. */
  many(n) { const [a, b] = n.sheet.split(':').map((q) => this.host.sheet(q)), l = this.host.between(a, b); if (!l) throw E.REF; return l.flatMap((s) => this.mat(new Ref(s, n.r1, n.c1, n.r2, n.c2))); }
  apply(f, args, x) { if (args.length > f.names.length) throw E.VALUE; const v = {}; f.names.forEach((n, i) => { v[n] = args[i] === undefined ? null : args[i]; }); if ((x.depth || 0) > 300) throw E.NUM; const y = { ...x, env: { v, up: f.env }, depth: (x.depth || 0) + 1 }; const out = this.node(f.body, y, true); return out instanceof Ref ? this.deref(out, x, true) : out; }
  struct(n, x) {
    const t = this.host.table(n.table, x.sheet, x.r, x.c); if (!t) throw E.REF; let s = n.v.trim(), part = null, c1 = t.c1, c2 = t.c2; const un = (q) => q.replace(/'(.)/g, '$1'), col = (q) => { const i = t.cols.findIndex((k) => k.trim().toLowerCase() === un(q).trim().toLowerCase()); if (i < 0) throw E.REF; return t.c1 + i; };
    let row = false; if (s.startsWith('@')) { row = true; s = s.slice(1).trim(); if (s.startsWith('[')) s = s.slice(1, -1); if (s) c1 = c2 = col(s); }
    else if (/^#/.test(s)) part = s.toLowerCase(); else if (s.startsWith('[')) { const l = s.match(/\[(?:[^\]']|'.)*\]/g).map((q) => q.slice(1, -1)), names = l.filter((q) => !q.startsWith('#')); for (const q of l) if (q.startsWith('#')) { const k = q.toLowerCase(); if (k === '#this row') row = true; else part = part && k === '#data' ? part + '+data' : k; } if (names.length) { c1 = col(names[0]); c2 = names[1] ? col(names[1]) : c1; if (c2 < c1) [c1, c2] = [c2, c1]; } } else if (s) c1 = c2 = col(s);
    if (row) { if (x.r < t.r1 || x.r > t.r2) throw E.VALUE; return new Ref(t.sheet, x.r, c1, x.r, c2); } const top = t.r1 + (t.head ? 1 : 0), bottom = t.r2 - (t.totals ? 1 : 0);
    if (part === '#all') return new Ref(t.sheet, t.r1, c1, t.r2, c2); if (part === '#headers') return new Ref(t.sheet, t.r1, c1, t.r1, c2); if (part === '#headers+data') return new Ref(t.sheet, t.r1, c1, bottom, c2); if (part === '#totals') { if (!t.totals) throw E.REF; return new Ref(t.sheet, t.r2, c1, t.r2, c2); } return new Ref(t.sheet, top, c1, bottom, c2);
  }
}
// Tables that many formulas look into are read once for each change, with a quick index of the first column.
Evaluator.prototype.look = function (ref) { const s = this.host.memo(ref.sheet), k = [ref.r1, ref.c1, ref.r2, ref.c2].join(); let m = s.get(k); if (!m) { m = this.mat(ref); s.set(k, m); } return m; };
Evaluator.prototype.index = function (ref) { if (ref.r2 - ref.r1 < 40) return null; const s = this.host.memo(ref.sheet), k = 'i' + [ref.r1, ref.c1, ref.r2, ref.c2].join(); let x = s.get(k); if (!x) { x = new Map(); this.look(ref).forEach((r, i) => { const v = r[0], q = typeof v === 'string' ? 's' + v.toLowerCase() : v; if (v !== null && !isErr(v) && !x.has(q)) x.set(q, i); }); s.set(k, x); } return x; };
