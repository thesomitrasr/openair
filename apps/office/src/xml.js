// Small helpers for the XML inside Word, Excel and PowerPoint files. Elements are found by local name, whatever prefix a file uses.
export const NS = {
  w: 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main', p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
  c: 'http://schemas.openxmlformats.org/drawingml/2006/chart', x: 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  xdr: 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing', mc: 'http://schemas.openxmlformats.org/markup-compatibility/2006',
};
export const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
export function parse(s) {
  const d = new DOMParser().parseFromString(s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s, 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error('Part of this file is damaged.');
  return d;
}
/** Parses a piece of XML that uses the usual prefixes. */
export const frag = (s) => parse(`<oa ${Object.entries(NS).filter(([k]) => k !== 'x').map(([k, v]) => `xmlns:${k}="${v}"`).join(' ')}>${s}</oa>`).documentElement;
export const kids = (e, n) => { const o = []; if (e) for (let k = e.firstElementChild; k; k = k.nextElementSibling) if (!n || k.localName === n) o.push(k); return o; };
export const kid = (e, ...path) => { for (const n of path) { if (!e) return null; let k = e.firstElementChild; while (k && k.localName !== n) k = k.nextElementSibling; e = k; } return e; };
export const deep = (e, n) => e ? [...e.getElementsByTagNameNS('*', n)] : [];
/** An attribute by local name, or by full name when it has a colon. */
export function at(e, n) {
  if (!e) return null; const v = e.getAttribute(n); if (v !== null || n.includes(':')) return v;
  for (const a of e.attributes) if (a.localName === n && a.prefix !== 'xmlns') return a.value; return null;
}
export const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
/** On/off elements: there without a value means on. */
export const onoff = (e) => { if (!e) return null; const v = at(e, 'val'); return v === null || !/^(0|false|off|none)$/i.test(v); };
// characters XML can't hold are left out, or the file would not open again
const BAD = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
export const esc = (s) => String(s ?? '').replace(BAD, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const escA = (s) => esc(s).replace(/\t/g, '&#9;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;');
const S = new XMLSerializer();
export const ser = (n) => S.serializeToString(n);
/** The start tag of the first element, exactly as the file had it, so its namespaces stay. */
export function rootTag(xml) { const m = /<(?![?!])[^>]+>/.exec(xml); return m[0].replace(/\/>$/, '>'); }
/** Takes out namespace lines that the root already has, so kept pieces don't grow. */
export function lean(xml, root) { return xml.replace(/ xmlns(:[\w.-]+)?="[^"]*"/g, (m) => (root.includes(m) ? '' : m)); }
export const setAttr = (e, name, v) => { if (v === null || v === undefined) e.removeAttribute(name); else if (name.includes(':')) e.setAttributeNS(NS[name.split(':')[0]] || null, name, v); else e.setAttribute(name, v); };
