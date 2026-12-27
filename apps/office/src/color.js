// Colors: theme colors with their light and dark steps, as Office files write them.
import { kid, kids, at, num } from './xml.js';
const NAMED = { black: '000000', white: 'FFFFFF', red: 'FF0000', green: '00FF00', blue: '0000FF', yellow: 'FFFF00', cyan: '00FFFF', magenta: 'FF00FF', darkBlue: '000080', darkCyan: '008080', darkGreen: '008000', darkMagenta: '800080', darkRed: '800000', darkYellow: '808000', darkGray: '808080', lightGray: 'C0C0C0', dkBlue: '000080', dkGreen: '008000', dkRed: '800000', dkGray: 'A9A9A9', ltGray: 'D3D3D3', gray: '808080', orange: 'FFA500' };
export const HIGHLIGHT = ['yellow', 'green', 'cyan', 'magenta', 'blue', 'red', 'darkBlue', 'darkCyan', 'darkGreen', 'darkMagenta', 'darkRed', 'darkYellow', 'darkGray', 'lightGray', 'black'];
export const named = (n) => NAMED[n] || null;
const rgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0), hex = (a) => a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export function toHsl(h) { const [r, g, b] = rgb(h).map((v) => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = l > 0.5 ? d / (2 - M - m) : d / (M + m), t = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [t / 6, s, l]; }
export function fromHsl([h, s, l]) { s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l)); const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return hex(s ? [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255] : [l * 255, l * 255, l * 255]); }
export const lighten = (h, tint) => { const c = toHsl(h); c[2] = tint < 0 ? c[2] * (1 + tint) : c[2] * (1 - tint) + tint; return fromHsl(c); };
export const luma = (h) => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 255000; };
/** Any CSS color as RRGGBB, or null for none. */
export function toHex(c) {
  if (c === null || c === undefined) return null; c = String(c).trim(); if (/^(none|clear|transparent|auto|)$/i.test(c)) return null; if (/^#?[0-9a-f]{6}$/i.test(c)) return c.replace('#', '').toUpperCase();
  const t = document.createElement('canvas').getContext('2d'); t.fillStyle = '#010203'; t.fillStyle = c; const o = t.fillStyle; if (o === '#010203') throw new Error("I don't know the color " + c.slice(0, 40) + '. Use one such as #019961.');
  if (o[0] === '#') return o.slice(1).toUpperCase(); return hex(o.match(/[\d.]+/g).slice(0, 3).map(Number));
}
export const DEFAULT_THEME = { colors: { dk1: '000000', lt1: 'FFFFFF', dk2: '0A2922', lt2: 'E8F3EE', accent1: '019961', accent2: '2F80ED', accent3: 'F2994A', accent4: '9B51E0', accent5: 'EB5757', accent6: '56B4B0', hlink: '017A4E', folHlink: '6B5B95' }, major: 'Calibri Light', minor: 'Calibri' };
export function readTheme(root) {
  const t = JSON.parse(JSON.stringify(DEFAULT_THEME)); if (!root) return t; const e = kid(root, 'themeElements');
  for (const c of kids(kid(e, 'clrScheme'))) { const v = c.firstElementChild; if (v) t.colors[c.localName] = six(v.localName === 'sysClr' ? at(v, 'lastClr') || (at(v, 'val') === 'window' ? 'FFFFFF' : '000000') : at(v, 'val')); }
  t.major = at(kid(e, 'fontScheme', 'majorFont', 'latin'), 'typeface') || t.major; t.minor = at(kid(e, 'fontScheme', 'minorFont', 'latin'), 'typeface') || t.minor; return t;
}
const MAP = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2', dark1: 'dk1', light1: 'lt1', dark2: 'dk2', light2: 'lt2', text1: 'dk1', background1: 'lt1', text2: 'dk2', background2: 'lt2', hyperlink: 'hlink', followedHyperlink: 'folHlink' };
export const themeColor = (theme, n, map) => theme.colors[map?.[n] || MAP[n] || n] || theme.colors[map?.[n]] || null;
/** Only six hex digits count as a color: files can hold anything. */
export const six = (h) => (/^[0-9A-Fa-f]{6}$/.test(h || '') ? h.toUpperCase() : '000000');
const REAL = /^(srgb|scheme|sys|prst|hsl|scrgb)Clr$/;
/** The color inside a DrawingML element such as solidFill: {c: 'RRGGBB', a: 0..1, theme: name or null} */
export function drawingColor(e, theme, map, ph) {
  const c = e && (REAL.test(e.localName) ? e : kids(e).find((k) => REAL.test(k.localName))); if (!c) return null;
  const v = at(c, 'val'); let h = c.localName === 'srgbClr' ? six(v) : c.localName === 'sysClr' ? six(at(c, 'lastClr')) : c.localName === 'prstClr' ? NAMED[v] || '000000' : c.localName === 'schemeClr' ? (v === 'phClr' ? ph?.c || '000000' : themeColor(theme, v, map) || '000000') : c.localName === 'scrgbClr' ? hex(['r', 'g', 'b'].map((k) => num(at(c, k)) / 100000 * 255)) : c.localName === 'hslClr' ? fromHsl([num(at(c, 'hue')) / 21600000, num(at(c, 'sat')) / 100000, num(at(c, 'lum')) / 100000]) : '000000', a = 1;
  h = (h || '000000').toUpperCase();
  for (const m of kids(c)) { const k = num(at(m, 'val')) / 100000, s = toHsl(h); switch (m.localName) {
    case 'lumMod': s[2] *= k; h = fromHsl(s); break; case 'lumOff': s[2] += k; h = fromHsl(s); break; case 'satMod': s[1] *= k; h = fromHsl(s); break; case 'satOff': s[1] += k; h = fromHsl(s); break;
    case 'tint': h = hex(rgb(h).map((x) => x * k + 255 * (1 - k))); break; case 'shade': h = hex(rgb(h).map((x) => x * k)); break; case 'alpha': a = k; break; case 'gray': h = hex(Array(3).fill(luma(h) * 255)); break; case 'inv': h = hex(rgb(h).map((x) => 255 - x)); break; default: } }
  return { c: h, a, theme: c.localName === 'schemeClr' && v !== 'phClr' && !kids(c).length ? v : null };
}
export const css = (c) => (!c ? 'transparent' : typeof c === 'string' ? '#' + c : c.a < 1 ? `rgba(${rgb(c.c).join(',')},${c.a})` : '#' + c.c);
