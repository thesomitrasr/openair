// Makes slides from words: used by the ready-made starts, Ask AI and the assistant. Own work of Timidlly.
import { X, into, EMU } from './deck.js';
import { kid, kids, at, esc } from '../xml.js';
import { chartOf } from '../chart-form.js';
const E = (v) => Math.round(v * EMU);
const runs = (t) => String(t).split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((q) => { const b = /^\*\*(.+)\*\*$/.exec(q); return `<a:r><a:rPr lang="en-US"${b ? ' b="1"' : ''}/><a:t>${esc(b ? b[1] : q)}</a:t></a:r>`; }).join('');
const lines = (l) => l.map((q) => (typeof q === 'string' ? { t: q } : q)).map((q) => `<a:p>${q.l ? `<a:pPr lvl="${Math.min(4, q.l)}"/>` : ''}${runs(q.t) || '<a:endParaRPr lang="en-US"/>'}</a:p>`).join('') || '<a:p><a:endParaRPr lang="en-US"/></a:p>';
export function setWords(d, e, l) { const tb = kid(e, 'txBody'); for (const p of kids(tb, 'p')) p.remove(); for (const p of kids(X(`<a:x>${lines(l)}</a:x>`))) tb.append(into(tb, p)); }
const isTitle = (p) => /^(title|ctrTitle)$/.test(p.type), isText = (p) => /^(obj|body|subTitle)$/.test(p.type);
const layoutFor = (d, u, want, o) => { const l = d.layouts(u.mp).map((q) => ({ ...q, type: at(d.part(q.path), 'type') || '' })), by = (...t) => t.map((k) => l.find((q) => q.type === k || q.name.toLowerCase() === k.toLowerCase())).find(Boolean); return (want && l.find((q) => q.name.toLowerCase() === want.toLowerCase()) || (o.quote ? by('Quote') : o.right ? by('twoObj') : o.first ? by('title', 'ctrTitle') : o.part ? by('secHead') : o.bare ? by('titleOnly') : null) || by('obj', 'tx') || l[Math.min(1, l.length - 1)]).path; };
/** One new slide. o: {layout, title, sub, body: [text or {t, l}], right: [...], quote, who, rows, chart: {type, rows, title}, notes, first, part}. It is not put in yet. */
export function makeSlide(d, o, u = d.byLayout(null)) {
  const bare = (o.rows || o.chart) && !o.body?.length, s = d.fresh(layoutFor(d, u, o.layout, { ...o, bare: !!bare && false })), tree = d.tree(s.root), sp = d.shapes(tree).filter((e) => e.localName === 'sp' && d.ph(e)), t = sp.find((e) => isTitle(d.ph(e))), rest = sp.filter((e) => isText(d.ph(e))); if (t && o.title) setWords(d, t, [o.title]);
  const first = o.quote ? [o.quote] : o.sub ? [o.sub] : o.body || [], second = o.quote ? (o.who ? [o.who] : null) : o.right; if (rest[0] && first.length) setWords(d, rest[0], first); if (rest[1] && second?.length) setWords(d, rest[1], second);
  if (o.rows || o.chart) {
    const spot = bare ? rest[0] : rest[1], u2 = d.under(s) || u, r = spot && d.rect(spot, u2) || { x: 80, y: 160, w: d.w - 160, h: d.h - 250 }, nid = Math.max(1, ...[...tree.getElementsByTagNameNS('*', 'cNvPr')].map((e) => +at(e, 'id') || 0)) + 1; spot?.remove();
    const frame = (h, uri, inner, name) => tree.append(into(tree, `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${nid}" name="${name}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${E(r.x)}" y="${E(r.y)}"/><a:ext cx="${E(r.w)}" cy="${E(h)}"/></p:xfrm><a:graphic><a:graphicData uri="${uri}">${inner}</a:graphicData></a:graphic></p:graphicFrame>`));
    if (o.chart) { const m = o.chart.model || chartOf(o.chart.rows.map((q) => q.map((v) => v ?? '')), { type: o.chart.type || 'column', title: o.chart.title || '', stacked: !!o.chart.stacked }); frame(r.h, 'http://schemas.openxmlformats.org/drawingml/2006/chart', `<c:chart r:id="${d.addChart(s.path, m, u2.theme)}"/>`, 'Chart'); }
    else { const C = Math.max(...o.rows.map((q) => q.length)), sz = o.rows.length > 9 ? 1200 : o.rows.length > 6 ? 1400 : 1600, rh = Math.min(52, Math.max(28, r.h / o.rows.length)); frame(rh * o.rows.length, 'http://schemas.openxmlformats.org/drawingml/2006/table', `<a:tbl><a:tblPr firstRow="1" bandRow="1"><a:tableStyleId>{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}</a:tableStyleId></a:tblPr><a:tblGrid>${Array(C).fill(`<a:gridCol w="${E(r.w / C)}"/>`).join('')}</a:tblGrid>${o.rows.map((q) => `<a:tr h="${E(rh)}">${Array.from({ length: C }, (_, i) => `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="${sz}"/><a:t>${esc(String(q[i] ?? '').replace(/\*\*/g, ''))}</a:t></a:r></a:p></a:txBody><a:tcPr anchor="ctr"/></a:tc>`).join('')}</a:tr>`).join('')}</a:tbl>`, 'Table'); }
  }
  if (o.notes) d.setNotes(s, o.notes); return s;
}
/** Reads an outline: "# Name of the talk", "## Slide", "- points", tables, "> a quote" and "Notes: ...". Gives a list for makeSlide. */
export function readOutline(text) {
  const out = []; let s = null, note = false; const put = (o) => { s = { body: [], ...o }; out.push(s); note = false; }, L = String(text).replace(/\r\n?/g, '\n').replace(/^```\w*\n|\n```\s*$/g, '').split('\n');
  for (let i = 0; i < L.length; i++) {
    const l = L[i].trimEnd(); if (!l.trim() || /^\s*([-*_]\s*){3,}$/.test(l)) { if (!l.trim()) continue; note = false; continue; } let m;
    if ((m = /^\s*(#{1,6})\s+(.*)$/.exec(l))) { const t = m[2].replace(/^slide\s*\d+\s*[:.-]\s*/i, '').replace(/\*\*/g, '').replace(/\s*#+$/, ''); put({ title: t, first: m[1].length === 1 && !out.length, part: m[1].length === 1 && !!out.length }); continue; }
    if (!s) put({ first: true, title: '' }); if ((m = /^\s*(?:\*\*)?(?:speaker )?notes?:?(?:\*\*)?:?\s*(.*)$/i.exec(l)) && /note/i.test(l.slice(0, 18)) && /:/.test(l.slice(0, 24))) { s.notes = m[1]; note = true; continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { const c = l.trim().slice(1, -1).split('|').map((q) => q.trim()); if (c.every((q) => /^:?-+:?$/.test(q))) continue; (s.rows ||= []).push(c); note = false; continue; }
    if ((m = /^\s*>\s?(.*)$/.exec(l))) { if (s.quote && /^[-\u2013\u2014]/.test(m[1])) s.who = m[1].replace(/^[-\u2013\u2014]\s*/, ''); else s.quote = (s.quote ? s.quote + ' ' : '') + m[1]; continue; }
    if ((m = /^(\s*)(?:[-*+\u2022]|\d+[.)])\s+(.*)$/.exec(l))) { s.body.push({ t: m[2], l: Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)) }); note = false; continue; }
    if (note) { s.notes += (s.notes ? '\n' : '') + l.trim(); continue; } if ((s.first || s.part) && !s.sub && !s.body.length) s.sub = l.trim().replace(/\*\*/g, ''); else s.body.push({ t: l.trim() });
  }
  for (const q of out) { if ((q.first || q.part) && q.body.length) { if (q.sub) q.body.unshift(q.sub); q.sub = null; q.first = q.part = false; } if (q.quote && q.body.length) { q.body.unshift({ t: '\u201C' + q.quote + '\u201D' }); q.quote = null; } }
  return out;
}
export const fromOutline = (d, text) => readOutline(text).map((o) => makeSlide(d, o));
