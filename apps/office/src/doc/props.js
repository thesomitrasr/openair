// Reading and writing the settings of paragraphs and letters (pPr, rPr) in Word files. What is not known here is kept as the file's own XML. Own work of Timidlly.
import { kids, kid, at, num, onoff, ser, esc, frag, lean } from '../xml.js';
import { named, themeColor, lighten, toHsl, fromHsl } from '../color.js';
export const P_ORDER = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'];
export const R_ORDER = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
export const inOrder = (list, order) => list.map((x, i) => [x, order.indexOf(x[0]) < 0 ? 999 : order.indexOf(x[0]), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map((x) => x[0][1]).join('');
const int = (e, n) => { const v = at(e, n); if (v === null) return null; const m = /^(-?[\d.]+)(pt|in|cm|mm|pc|pi)?$/.exec(v.trim()); if (!m) return null; return Math.round(parseFloat(m[1]) * ({ pt: 20, in: 1440, cm: 566.93, mm: 56.693, pc: 240, pi: 240 }[m[2]] || 1)); };
/** Keeps XML as text that works anywhere in this file: the file's own prefixes stay. */
export const keep = (e, root) => lean(ser(e), root);
const cache = new Map();
/** A kept piece of XML as an element again. */
export function el(xml, root = '') { let e = cache.get(xml); if (!e) { e = parseIn(xml, root).firstElementChild; if (cache.size > 4000) cache.clear(); cache.set(xml, e); } return e; }
export function parseIn(xml, root = '') { const ns = (root.match(/ xmlns:[\w.-]+="[^"]*"/g) || []).filter((m) => !/xmlns:(w|r|a|p|wp|pic|c|xdr|mc)=/.test(m)).join(''); if (!ns) return frag(xml); const d = new DOMParser().parseFromString(`<oa ${ns} ${STD}>${xml}</oa>`, 'application/xml'); if (d.getElementsByTagName('parsererror').length) return frag('<w:none/>'); return d.documentElement; }
const STD = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';

export function wordColor(e, theme, attr = 'val', T = 'theme') {
  if (!e) return null; const n = at(e, T + 'Color'), v = at(e, attr); let c = n && theme ? themeColor(theme, n) : null;
  if (c) { const p = T === 'theme' ? 'theme' : 'themeFill', t = at(e, p + 'Tint'), s = at(e, p + 'Shade'); if (t) c = lighten(c, 1 - parseInt(t, 16) / 255); if (s) { const h = toHsl(c); h[2] *= parseInt(s, 16) / 255; c = fromHsl(h); } return c; }
  return v && /^[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : v && v !== 'auto' ? named(v) : null;
}
export function shadeOf(e, theme) { if (!e) return null; const v = at(e, 'val'), fill = wordColor(e, theme, 'fill', 'themeFill'), ink = wordColor(e, theme, 'color') || '000000', m = /^pct(\d+)$/.exec(v || ''); if (v === 'solid') return ink; if (m) { const k = parseInt(m[1], 10) / 100, f = fill || 'FFFFFF'; return [0, 2, 4].map((i) => Math.round(parseInt(ink.slice(i, i + 2), 16) * k + parseInt(f.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase(); } return fill; }
export const edges = (e, theme) => { const o = {}; for (const k of kids(e)) { const v = at(k, 'val') || 'none', n = { start: 'left', end: 'right' }[k.localName] || k.localName; o[n] = { v, sz: num(at(k, 'sz'), 4), c: wordColor(k, theme, 'color') || null, space: num(at(k, 'space')) }; } return o; };
export const lineCss = (b) => { if (!b || b.v === 'nil' || b.v === 'none') return 'none'; const w = Math.max(1, Math.round(b.sz / 6 * 10) / 10), k = /^dot(ted)?$/.test(b.v) ? 'dotted' : /dash|dotDash/i.test(b.v) ? 'dashed' : /double|triple|thinThick|thickThin/i.test(b.v) ? 'double' : 'solid'; return `${k === 'double' ? Math.max(3, /thin/i.test(b.v) ? w : w * 2) : w}px ${k} #${b.c || '000000'}`; };

const KNOWN_P = new Set(['pStyle', 'keepNext', 'pageBreakBefore', 'numPr', 'shd', 'bidi', 'spacing', 'ind', 'contextualSpacing', 'jc', 'sectPr', 'pPrChange']);
/** The settings of a paragraph as plain values. raw: pieces kept as XML, [[name, xml], ...]. */
export function readP(e, c) {
  const o = {}; if (!e) return o; const raw = [];
  for (const k of kids(e)) {
    const n = k.localName; switch (n) {
      case 'pStyle': o.style = at(k, 'val'); break; case 'keepNext': o.kn = onoff(k); break; case 'pageBreakBefore': o.pb = onoff(k); break; case 'bidi': o.rtl = onoff(k); break; case 'contextualSpacing': o.ctx = onoff(k); break;
      case 'numPr': { const i = kid(k, 'numId'), l = kid(k, 'ilvl'); if (i) o.num = at(i, 'val'); if (l) o.lvl = num(at(l, 'val')); if (!i && !l) raw.push([n, keep(k, c.root)]); break; }
      case 'shd': o.sh = shadeOf(k, c.theme) || (at(k, 'val') === 'clear' ? 'none' : null); o.shx = keep(k, c.root); break;
      case 'spacing': { const b = int(k, 'before'), a = int(k, 'after'), l = int(k, 'line'); if (b !== null) o.sb = b; if (a !== null) o.sa = a; if (l) { o.line = l; o.rule = at(k, 'lineRule') || 'auto'; } if (at(k, 'beforeAutospacing') !== null && !/^(0|false|off)$/.test(at(k, 'beforeAutospacing'))) o.sb = 280; if (at(k, 'afterAutospacing') !== null && !/^(0|false|off)$/.test(at(k, 'afterAutospacing'))) o.sa = 280; o.spx = keep(k, c.root); break; }
      case 'ind': { const l = int(k, 'left') ?? int(k, 'start'), r = int(k, 'right') ?? int(k, 'end'), f = int(k, 'firstLine'), h = int(k, 'hanging'); if (l !== null) o.il = l; if (r !== null) o.ir = r; if (h !== null) o.fi = -h; else if (f !== null) o.fi = f; o.inx = keep(k, c.root); break; }
      case 'jc': { const v = at(k, 'val'); o.align = { start: 'left', end: 'right', left: 'left', right: 'right', center: 'center', both: 'both', distribute: 'both' }[v] || (/Kashida/.test(v) ? 'both' : 'left'); break; }
      case 'sectPr': o.sect = keep(k, c.root); break;
      case 'tabs': o.tabs = tabsOf(k); raw.push([n, keep(k, c.root)]); break; case 'pBdr': o.bdr = edges(k, c.theme); raw.push([n, keep(k, c.root)]); break; case 'outlineLvl': o.olvl = num(at(k, 'val')); raw.push([n, keep(k, c.root)]); break;
      default: raw.push([n, keep(k, c.root)]);
    }
  }
  if (raw.length) o.raw = raw; return o;
}
const tabsOf = (e) => kids(e, 'tab').map((t) => ({ v: at(t, 'val'), pos: int(t, 'pos') || 0, lead: at(t, 'leader') }));
export const P_ATTRS = ['style', 'align', 'num', 'lvl', 'il', 'ir', 'fi', 'sb', 'sa', 'line', 'rule', 'pb', 'kn', 'ctx', 'sh', 'shx', 'spx', 'inx', 'rtl', 'sect'];
const oneTag = (name, a) => `<w:${name}${Object.entries(a).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => ` w:${k}="${esc(v)}"`).join('')}/>`;
const patch = (xml, name, a, drop) => { const o = {}; if (xml) { const e = el(xml); for (const t of e.attributes) if (t.prefix !== 'xmlns' && t.localName !== 'xmlns' && !drop.includes(t.localName)) o[t.localName] = t.value; } return oneTag(name, { ...o, ...a }); };
/** The pPr element of a paragraph node's attributes. */
export function writeP(a, c) {
  const l = [], on = (n, v) => { if (v !== null && v !== undefined) l.push([n, `<w:${n}${v ? '' : ' w:val="0"'}/>`]); };
  if (a.style) { l.push(['pStyle', oneTag('pStyle', { val: a.style })]); c?.used?.add(a.style); } on('keepNext', a.kn); on('pageBreakBefore', a.pb); on('bidi', a.rtl); on('contextualSpacing', a.ctx);
  if (a.num !== null && a.num !== undefined || a.lvl) l.push(['numPr', `<w:numPr>${a.lvl !== null && a.lvl !== undefined ? `<w:ilvl w:val="${a.lvl}"/>` : a.num && a.num !== '0' ? '<w:ilvl w:val="0"/>' : ''}${a.num !== null && a.num !== undefined ? `<w:numId w:val="${esc(a.num)}"/>` : ''}</w:numPr>`]);
  if (a.shx) l.push(['shd', a.shx]); else if (a.sh) l.push(['shd', oneTag('shd', { val: 'clear', color: 'auto', fill: a.sh === 'none' ? 'auto' : a.sh })]);
  if ([a.sb, a.sa, a.line].some((v) => v !== null && v !== undefined) || a.spx) l.push(['spacing', patch(a.spx, 'spacing', { before: a.sb, after: a.sa, line: a.line, lineRule: a.line ? a.rule || 'auto' : null }, ['before', 'after', 'line', 'lineRule'])]);
  if ([a.il, a.ir, a.fi].some((v) => v !== null && v !== undefined) || a.inx) l.push(['ind', patch(a.inx, 'ind', { left: a.il, right: a.ir, firstLine: a.fi !== null && a.fi >= 0 ? a.fi : null, hanging: a.fi < 0 ? -a.fi : null }, ['left', 'right', 'start', 'end', 'firstLine', 'hanging'])]);
  if (a.align) l.push(['jc', oneTag('jc', { val: a.align })]); if (a.sect) l.push(['sectPr', a.sect]); for (const r of a.raw || []) l.push(r);
  return l.length ? `<w:pPr>${inOrder(l, P_ORDER)}</w:pPr>` : '';
}

/** The settings of letters as plain values. */
export function readR(e, c) {
  const o = {}; if (!e) return o; const raw = [];
  for (const k of kids(e)) {
    const n = k.localName, v = at(k, 'val'); switch (n) {
      case 'rStyle': o.cs = v; break; case 'b': o.b = onoff(k); break; case 'i': o.i = onoff(k); break; case 'bCs': case 'iCs': case 'szCs': break; case 'strike': o.s = onoff(k); break;
      case 'rFonts': { const th = at(k, 'asciiTheme') || at(k, 'hAnsiTheme'); o.font = (th && c.theme ? (/^major/.test(th) ? c.theme.major : c.theme.minor) : null) || at(k, 'ascii') || at(k, 'hAnsi') || at(k, 'cs') || at(k, 'eastAsia') || null; if (!o.font) { delete o.font; raw.push([n, keep(k, c.root)]); } else o.fx = keep(k, c.root); break; }
      case 'sz': { const z = parseFloat(v); if (z) o.sz = /pt$/.test(v) ? z * 2 : z; break; } case 'color': { const h = wordColor(k, c.theme); o.color = h || 'auto'; if (at(k, 'themeColor') || !h) o.cx = keep(k, c.root); break; }
      case 'highlight': o.hl = v === 'none' ? 'none' : v; break; case 'u': o.u = v || 'single'; if (at(k, 'color') || at(k, 'themeColor')) o.ux = keep(k, c.root); break; case 'vertAlign': o.va = v; break;
      case 'caps': o.caps = onoff(k) ? 'caps' : 'none'; break; case 'smallCaps': if (o.caps !== 'caps') o.caps = onoff(k) ? 'small' : 'none'; break;
      default: raw.push([n, keep(k, c.root)]); if (n === 'vanish') o.vanish = onoff(k); else if (n === 'shd') o.bg = shadeOf(k, c.theme); else if (n === 'spacing') o.sp = int(k, 'val'); else if (n === 'dstrike') o.ds = onoff(k); else if (n === 'position') o.pos = num(v); else if (n === 'bdr') o.bd = lineCss({ v: v || 'single', sz: num(at(k, 'sz'), 4), c: wordColor(k, c.theme, 'color') }); else if (n === 'rtl') o.rtl = onoff(k);
    }
  }
  if (o.rtl) { const b = kid(e, 'bCs'), i = kid(e, 'iCs'), z = kid(e, 'szCs'); if (b) o.b = onoff(b); if (i) o.i = onoff(i); if (z && parseFloat(at(z, 'val'))) o.sz = parseFloat(at(z, 'val')); }
  if (raw.length) o.raw = raw; return o;
}
/** The rPr element from plain values, the other way round. */
export function writeR(o, c) {
  const l = [], on = (n, v) => { if (v !== null && v !== undefined) l.push([n, `<w:${n}${v ? '' : ' w:val="0"'}/>`]); };
  if (o.cs) { l.push(['rStyle', oneTag('rStyle', { val: o.cs })]); c?.used?.add(o.cs); } if (o.font) l.push(['rFonts', o.fx || oneTag('rFonts', { ascii: o.font, hAnsi: o.font, eastAsia: o.font, cs: o.font })]);
  on('b', o.b); on('bCs', o.b); on('i', o.i); on('iCs', o.i); on('strike', o.s); if (o.caps === 'caps') on('caps', true); else if (o.caps === 'small') on('smallCaps', true); else if (o.caps === 'none') { on('caps', false); on('smallCaps', false); }
  if (o.color) l.push(['color', o.cx || oneTag('color', { val: o.color })]); if (o.sz) l.push(['sz', oneTag('sz', { val: o.sz })], ['szCs', oneTag('szCs', { val: o.sz })]);
  if (o.hl) { if (/^[0-9A-F]{6}$/.test(o.hl)) { if (!(o.raw || []).some((r) => r[0] === 'shd')) l.push(['shd', oneTag('shd', { val: 'clear', color: 'auto', fill: o.hl })]); } else l.push(['highlight', oneTag('highlight', { val: o.hl })]); } if (o.u) l.push(['u', o.ux || oneTag('u', { val: o.u })]); if (o.va) l.push(['vertAlign', oneTag('vertAlign', { val: o.va })]);
  for (const r of o.raw || []) l.push(r); return l.length ? `<w:rPr>${inOrder(l, R_ORDER)}</w:rPr>` : '';
}
