// Just enough ASN.1 (DER) to make and read the signatures in a PDF. Keys and sums are the browser's own (Web Crypto).
const cat = (...a) => { const n = a.reduce((s, b) => s + b.length, 0), o = new Uint8Array(n); let i = 0; for (const b of a) { o.set(b, i); i += b.length; } return o; };
export { cat };
export function tlv(tag, ...body) {
  const b = cat(...body), n = b.length;
  const len = n < 128 ? [n] : n < 256 ? [0x81, n] : n < 65536 ? [0x82, n >> 8, n & 255] : [0x83, n >> 16, (n >> 8) & 255, n & 255];
  return cat(new Uint8Array([tag, ...len]), b);
}
export const seq = (...b) => tlv(0x30, ...b);
const cmp = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
export const set = (...b) => tlv(0x31, ...b.sort(cmp));
export const NULL = new Uint8Array([5, 0]);
export const octets = (b) => tlv(4, b);
export const bits = (b, unused = 0) => tlv(3, new Uint8Array([unused]), b);
export const bool = (v) => tlv(1, new Uint8Array([v ? 255 : 0]));
export const utf8 = (s) => tlv(0x0c, new TextEncoder().encode(s));
export function int(v) {
  let b = typeof v === 'number' ? new Uint8Array([v]) : v;
  let i = 0; while (i < b.length - 1 && b[i] === 0) i++;
  b = b.slice(i);
  return tlv(2, b[0] & 128 ? cat(new Uint8Array([0]), b) : b);
}
export function oid(s) {
  const p = s.split('.').map(Number), o = [p[0] * 40 + p[1]];
  for (let n of p.slice(2)) { const t = [n & 127]; while ((n = Math.floor(n / 128))) t.unshift((n & 127) | 128); o.push(...t); }
  return tlv(6, new Uint8Array(o));
}
const p2 = (n) => String(n).padStart(2, '0');
export function time(d) {
  const y = d.getUTCFullYear(), rest = p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + p2(d.getUTCSeconds()) + 'Z';
  return y < 2050 ? tlv(0x17, new TextEncoder().encode(p2(y % 100) + rest)) : tlv(0x18, new TextEncoder().encode(y + rest));
}

/** Read one element: {tag, body, raw, kids()} */
export function read(b, at = 0) {
  if (at + 2 > b.length) throw new Error('Cut short');
  const tag = b[at]; let n = b[at + 1], i = at + 2;
  if (n === 0x80) throw new Error('Open-ended length');
  if (n > 128) { let k = n & 127; if (k > 4) throw new Error('Too long'); n = 0; while (k--) n = n * 256 + b[i++]; }
  if (i + n > b.length) throw new Error('Cut short');
  const body = b.subarray(i, i + n);
  return { tag, body, raw: b.subarray(at, i + n), end: i + n, kids() { const o = []; let j = 0; while (j < body.length) { const e = read(body, j); o.push(e); j = e.end; } return o; } };
}
export function readOid(e) {
  const b = e.body, o = [Math.min(2, Math.floor(b[0] / 40))]; o.push(b[0] - o[0] * 40);
  let n = 0; for (const x of b.subarray(1)) { n = n * 128 + (x & 127); if (!(x & 128)) { o.push(n); n = 0; } }
  return o.join('.');
}
export function readTime(e) {
  const s = new TextDecoder().decode(e.body), g = e.tag === 0x18 ? s : (+s.slice(0, 2) < 50 ? '20' : '19') + s;
  return new Date(`${g.slice(0, 4)}-${g.slice(4, 6)}-${g.slice(6, 8)}T${g.slice(8, 10)}:${g.slice(10, 12)}:${g.slice(12, 14)}Z`);
}
