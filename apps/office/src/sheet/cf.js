// Colors that follow the values: which rules fit a cell, worked out once for each change. Own work of Timidlly.
import { translate, isErr, isMat, compare, rangeName } from './formula.js';
import { inside } from './book.js';
const mix = (a, b, t) => [0, 2, 4].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
function facts(book, s, d, r) {
  if (r._v === book.version && r._s === s) return r; r._v = book.version; r._s = s; r.stats = null; if (!['colorScale', 'dataBar', 'top10', 'aboveAverage', 'duplicateValues', 'uniqueValues'].includes(r.type)) return r;
  const l = [], seen = new Map(); for (const g of d.at) { const R = Math.min(g.r2, s.maxR), C = Math.min(g.c2, s.maxC); for (let i = g.r1; i <= R; i++) for (let j = g.c1; j <= C; j++) { const v = book.value(s, i, j); if (typeof v === 'number') l.push(v); if (v !== null && v !== '') { const k = typeof v === 'string' ? v.toLowerCase() : v; seen.set(k, (seen.get(k) || 0) + 1); } } } l.sort((a, b) => a - b); r.seen = seen; r.stats = { l, n: l.length, min: l[0] ?? 0, max: l[l.length - 1] ?? 0, avg: l.reduce((a, b) => a + b, 0) / (l.length || 1) };
  if (r.pts) r.at = r.pts.map((p) => { const st = r.stats, x = p.v === null || p.v === undefined ? 0 : num(book, s, p.v, d); if (p.t === 'min' || p.t === 'autoMin') return p.t === 'autoMin' ? Math.min(0, st.min) : st.min; if (p.t === 'max' || p.t === 'autoMax') return st.max; if (p.t === 'percent') return st.min + (st.max - st.min) * x / 100; if (p.t === 'percentile') { const q = x / 100 * (st.n - 1), i = Math.floor(q); return (st.l[i] ?? 0) + (q - i) * ((st.l[i + 1] ?? st.l[i] ?? 0) - (st.l[i] ?? 0)); } return x; }); return r;
}
const calc = (book, s, f, r, c) => { try { const v = book.ev.run(f, s, r, c, false).v; return isMat(v) ? v[0][0] : v; } catch { return null; } };
const num = (book, s, f, d) => (Number.isFinite(+f) ? +f : +calc(book, s, f, d.at[0].r1, d.at[0].c1) || 0);
/** What the rules add to a cell: {fill, color, b, bar: {part, color}} or null */
export function look(book, s, r, c) {
  let out = null; if (!s.cf.length) return null; const hit = []; for (const d of s.cf) for (const g of d.at) if (inside(g, r, c)) { for (const q of d.rules) hit.push([q, d]); break; } if (!hit.length) return null; hit.sort((a, b) => a[0].pri - b[0].pri); const v = book.value(s, r, c);
  for (const [q, d] of hit) {
    facts(book, s, d, q); const home = d.at[0], fx = (i) => calc(book, s, translate(q.f[i], r - home.r1, c - home.c1), r, c), txt = isErr(v) ? '' : String(v ?? '').toLowerCase(); let on = false;
    if (q.type === 'colorScale') { if (typeof v === 'number' && q.stats.n) { const p = q.at, k = q.colors; let i = 0; while (i < p.length - 2 && v > p[i + 1]) i++; const t = p[i + 1] === p[i] ? 0 : Math.max(0, Math.min(1, (v - p[i]) / (p[i + 1] - p[i]))); out = { ...out, fill: out?.fill || mix(k[i] || 'FFFFFF', k[i + 1] || 'FFFFFF', t) }; } continue; }
    if (q.type === 'dataBar') { if (typeof v === 'number') { const lo = Math.min(q.at?.[0] ?? q.stats.min, q.stats.min >= 0 ? 0 : q.stats.min), hi = q.at?.[1] ?? q.stats.max; out = { ...out, bar: { part: hi === lo ? 0 : Math.max(0, Math.min(1, (v - lo) / (hi - lo))), color: q.colors?.[0] || '5FDDAA' } }; } continue; }
    switch (q.type) {
      case 'cellIs': { if (v === null && q.op !== 'equal' && q.op !== 'notEqual') break; const a = fx(0), b = q.f[1] ? fx(1) : null, k = compare(v, a); if (isErr(v)) break; on = { equal: k === 0, notEqual: k !== 0, greaterThan: k > 0, lessThan: k < 0, greaterThanOrEqual: k >= 0, lessThanOrEqual: k <= 0, between: k >= 0 && compare(v, b) <= 0, notBetween: k < 0 || compare(v, b) > 0 }[q.op]; break; }
      case 'expression': case 'timePeriod': { const x = q.f[0] ? fx(0) : false; on = x === true || (typeof x === 'number' && x !== 0); break; }
      case 'containsText': on = !!q.text && txt.includes(q.text.toLowerCase()); break; case 'notContainsText': on = !!q.text && !txt.includes(q.text.toLowerCase()); break; case 'beginsWith': on = txt.startsWith((q.text || '').toLowerCase()); break; case 'endsWith': on = txt.endsWith((q.text || '').toLowerCase()); break;
      case 'containsBlanks': on = txt.trim() === ''; break; case 'notContainsBlanks': on = txt.trim() !== ''; break; case 'containsErrors': on = isErr(v); break; case 'notContainsErrors': on = !isErr(v); break;
      case 'duplicateValues': case 'uniqueValues': { const n = q.seen.get(typeof v === 'string' ? v.toLowerCase() : v); on = v !== null && v !== '' && (q.type === 'duplicateValues' ? n > 1 : n === 1); break; }
      case 'top10': { const n = Math.max(1, q.pct ? Math.floor(q.stats.n * q.rank / 100) : q.rank); on = typeof v === 'number' && (q.low ? v <= q.stats.l[Math.min(n, q.stats.n) - 1] : v >= q.stats.l[Math.max(0, q.stats.n - n)]); break; } case 'aboveAverage': on = typeof v === 'number' && (q.below ? v < q.stats.avg : v > q.stats.avg); break; default:
    }
    if (on) { if (q.look) out = { ...q.look, ...out }; if (q.stop) break; }
  } return out;
}
export const topLeft = (g) => rangeName({ r1: g.r1, c1: g.c1, r2: g.r1, c2: g.c1 });
