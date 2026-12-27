// What a document is made of, for the editor (ProseMirror, MIT). Each piece remembers the XML it came from. Own work of Timidlly.
import { Schema } from 'prosemirror-model';
import { tableNodes } from 'prosemirror-tables';
import { named } from '../color.js';
import { fam } from '../ui.js';
import { lineCss } from './props.js';
export const px = (t) => +(t / 15).toFixed(2);
const nul = (l) => Object.fromEntries(l.map((k) => [k, { default: null }]));
export const cls = (id) => String(id || '').replace(/[^\w-]/g, (c) => '_' + c.charCodeAt(0).toString(16));
/** CSS of a paragraph's own settings, or of a style's. ff: how tall this font's line is. */
export function pCss(o) {
  let s = ''; const v = (k, x) => { if (x !== null && x !== undefined) s += `--${k}:${px(x)}px;`; }; v('il', o.il); v('ir', o.ir); v('fi', o.fi); v('sb', o.sb); v('sa', o.sa);
  if (o.line) s += o.rule === 'exact' ? `line-height:${px(o.line)}px;` : o.rule === 'atLeast' ? `line-height:max(${px(o.line)}px,1em*var(--ff));` : `--lm:${+(o.line / 240).toFixed(4)};line-height:calc(var(--lm)*var(--ff));`;
  if (o.align) s += `text-align:${{ both: 'justify', left: 'start', right: 'end' }[o.align] || o.align};`; if (o.sh) s += `--sh:${o.sh === 'none' ? 'transparent' : '#' + o.sh};`;
  if (o.bdr) for (const [k, n] of [['top', 'bt'], ['bottom', 'bb'], ['left', 'bl'], ['right', 'br']]) if (o.bdr[k]) s += `--${n}:${lineCss(o.bdr[k])};--${n}s:${(o.bdr[k].space * 1.333).toFixed(1)}px;`; return s;
}
export const boxed = (o) => !!(o.sh && o.sh !== 'none') || !!(o.bdr && Object.keys(o.bdr).length);
/** CSS of letters. */
export function rCss(o) {
  let s = ''; if (o.font) s += `font-family:${fam(o.font).replace(/"/g, "'")};`; if (o.sz) s += `font-size:${o.sz / 2}pt;`; if (o.b !== undefined && o.b !== null) s += `font-weight:${o.b ? 700 : 400};`; if (o.i !== undefined && o.i !== null) s += `font-style:${o.i ? 'italic' : 'normal'};`; if (o.color) s += `color:${o.color === 'auto' ? 'var(--auto,#000)' : '#' + o.color};`;
  const d = [o.u && o.u !== 'none' && 'underline', (o.s || o.ds) && 'line-through'].filter(Boolean); if (d.length) s += `text-decoration:${d.join(' ')}${{ double: ' double', dotted: ' dotted', dash: ' dashed', wave: ' wavy' }[o.u] || ''};`; else if (o.u === 'none' || o.s === false) s += 'text-decoration:none;';
  if (o.hl) s += `background-color:${o.hl === 'none' ? 'transparent' : '#' + (named(o.hl) || o.hl)};`; else if (o.bg) s += `background-color:#${o.bg};`; if (o.caps) s += o.caps === 'caps' ? 'text-transform:uppercase;' : o.caps === 'small' ? 'font-variant-caps:small-caps;' : 'text-transform:none;font-variant-caps:normal;'; if (o.sp) s += `letter-spacing:${px(o.sp)}px;`; if (o.vanish) s += 'display:none;'; if (o.bd && o.bd !== 'none') s += `border:${o.bd};`; if (o.pos) s += `position:relative;top:${-o.pos / 2}pt;`; return s;
}
const T = tableNodes({ tableGroup: 'block', cellContent: 'block+', cellAttributes: {} }), span = (o) => ['span', { style: rCss(o) }, 0], num = (v) => (v === null || v === '' ? null : Number(v));
const cellAttrs = { colspan: { default: 1 }, rowspan: { default: 1 }, colwidth: { default: null }, ...nul(['raw', 'sh', 'va', 'bdr', 'mar']), ghost: { default: false } };
const cellTag = { tableRole: 'cell', content: 'block+', isolating: true, attrs: cellAttrs, parseDOM: [{ tag: 'td' }, { tag: 'th' }], toDOM(n) { const a = n.attrs, o = {}; if (a.colspan > 1) o.colspan = a.colspan; if (a.rowspan > 1) o.rowspan = a.rowspan; if (a.colwidth) o['data-colwidth'] = a.colwidth.join(','); if (a.ghost) o.class = 'ghost'; return ['td', o, 0]; } };
export const schema = new Schema({
  nodes: {
    doc: { content: 'block+', attrs: { sect: { default: '' } } },
    p: { group: 'block', content: 'inline*', attrs: nul(['style', 'align', 'num', 'lvl', 'il', 'ir', 'fi', 'sb', 'sa', 'line', 'rule', 'pb', 'kn', 'ctx', 'sh', 'shx', 'spx', 'inx', 'rtl', 'sect', 'tabs', 'bdr', 'olvl', 'raw']), parseDOM: [{ tag: 'p' }], toDOM(n) { const a = n.attrs, s = pCss(a), c = ['s-' + cls(a.style || 'default')]; if (boxed(a)) c.push('bx'); return ['p', { class: c.join(' '), style: s || null, dir: a.rtl === null ? null : a.rtl ? 'rtl' : 'ltr' }, 0]; } },
    ...T, table: { ...T.table, attrs: nul(['raw', 'style', 'jc', 'ind', 'look', 'bdr', 'mar', 'grid', 'w']), toDOM: () => ['table', ['tbody', 0]] },
    table_row: { ...T.table_row, attrs: nul(['raw', 'h', 'hr', 'head', 'ex']), toDOM(n) { return ['tr', n.attrs.h ? { style: `height:${px(n.attrs.h)}px` } : {}, 0]; } }, table_cell: cellTag, table_header: { ...cellTag, tableRole: 'header_cell', parseDOM: [] },
    wrapb: { group: 'block', content: 'block+', attrs: { open: {}, close: {} }, toDOM: () => ['div', { class: 'wrapb' }, 0] },
    rawb: { group: 'block', atom: true, selectable: true, attrs: { xml: {}, show: { default: '' } }, toDOM: (n) => ['div', { class: n.attrs.show ? 'rawb' : 'rawb off' }, n.attrs.show] },
    text: { group: 'inline' },
    br: { group: 'inline', inline: true, selectable: false, attrs: { clear: { default: null } }, parseDOM: [{ tag: 'br' }], toDOM: () => ['br'] },
    pb: { group: 'inline', inline: true, selectable: false, attrs: { kind: { default: 'page' } }, toDOM: (n) => ['span', { class: 'pb', 'data-k': n.attrs.kind }] },
    tab: { group: 'inline', inline: true, selectable: false, attrs: { xml: { default: null } }, toDOM: () => ['span', { class: 'tab' }, '\u200B'] },
    draw: { group: 'inline', inline: true, draggable: true, attrs: { xml: { default: null }, kind: { default: 'image' }, w: { default: 100 }, h: { default: 100 }, media: { default: null }, alt: { default: '' }, crop: { default: null }, pos: { default: null }, data: { default: null }, rot: { default: 0 } }, toDOM: (n) => drawDom(n) },
    rawi: { group: 'inline', inline: true, atom: true, selectable: true, attrs: { xml: {}, kind: { default: 'hidden' }, show: { default: '' }, f: { default: null } }, toDOM: (n) => rawDom(n) },
  },
  marks: {
    box: { attrs: { id: {}, kind: {}, open: {}, close: {}, d: { default: 0 }, who: { default: null } }, excludes: '', toDOM: (m) => ['span', { class: 'k-' + m.attrs.kind, title: m.attrs.who }, 0] },
    link: { attrs: { href: { default: null }, anchor: { default: null }, xa: { default: null }, id: { default: 0 }, d: { default: 50 } }, inclusive: false, toDOM: (m) => ['a', { 'data-href': m.attrs.href || '#' + m.attrs.anchor, title: m.attrs.href ? m.attrs.href + '\nCtrl + click to open' : null }, 0] },
    cs: { attrs: { v: {} }, toDOM: (m) => ['span', { class: 'c-' + cls(m.attrs.v) }, 0] },
    rx: { attrs: { raw: {}, css: { default: '' } }, toDOM: (m) => ['span', { style: m.attrs.css || null }, 0] },
    font: { attrs: { v: {}, x: { default: null } }, toDOM: (m) => span({ font: m.attrs.v }) }, size: { attrs: { v: {} }, toDOM: (m) => span({ sz: num(m.attrs.v) }) },
    color: { attrs: { v: {}, x: { default: null } }, toDOM: (m) => span({ color: m.attrs.v }) }, hl: { attrs: { v: {} }, toDOM: (m) => span({ hl: m.attrs.v }) },
    b: { attrs: { v: { default: true } }, toDOM: (m) => span({ b: m.attrs.v }) }, i: { attrs: { v: { default: true } }, toDOM: (m) => span({ i: m.attrs.v }) }, caps: { attrs: { v: {} }, toDOM: (m) => span({ caps: m.attrs.v }) },
    u: { attrs: { v: { default: 'single' }, x: { default: null } }, toDOM: (m) => span({ u: m.attrs.v }) }, s: { attrs: { v: { default: true } }, toDOM: (m) => span({ s: m.attrs.v }) },
    va: { attrs: { v: {} }, excludes: 'va', toDOM: (m) => ['span', { class: m.attrs.v === 'superscript' ? 'sup' : m.attrs.v === 'subscript' ? 'sub' : null }, 0] },
  },
});
let drawDom = () => ['span'], rawDom = (n) => ['span', { class: 'rawi' }, n.attrs.show];
export const setDom = (d, r) => { drawDom = d; rawDom = r; };
const M = schema.marks, plain = { b: 'b', i: 'i', s: 's', va: 'va', caps: 'caps', sz: 'size', cs: 'cs', hl: 'hl' };
/** Plain values (from readR) as marks, and back. */
export function toMarks(o) { const l = []; for (const k in plain) if (o[k] !== undefined && o[k] !== null) l.push(M[plain[k]].create({ v: o[k] })); if (o.font) l.push(M.font.create({ v: o.font, x: o.fx || null })); if (o.color) l.push(M.color.create({ v: o.color, x: o.cx || null })); if (o.u) l.push(M.u.create({ v: o.u, x: o.ux || null })); if (o.raw) l.push(M.rx.create({ raw: o.raw, css: rCss({ vanish: o.vanish, bg: o.bg, sp: o.sp, ds: o.ds, bd: o.bd, pos: o.pos }) })); return l.sort((a, b) => a.type.rank - b.type.rank); }
export function fromMarks(marks) { const o = {}; for (const m of marks) switch (m.type.name) { case 'font': o.font = m.attrs.v; o.fx = m.attrs.x; break; case 'color': o.color = m.attrs.v; o.cx = m.attrs.x; break; case 'u': o.u = m.attrs.v; o.ux = m.attrs.x; break; case 'size': o.sz = m.attrs.v; break; case 'rx': o.raw = m.attrs.raw; break; case 'box': case 'link': break; default: o[m.type.name] = m.attrs.v; } return o; }
