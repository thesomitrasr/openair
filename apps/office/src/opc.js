// The zip package that .docx, .xlsx and .pptx files are. Parts we don't touch go back exactly as they came.
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { parse, kids, at, esc, HEAD, ser } from './xml.js';
const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', CT = '[Content_Types].xml', MOST = 1.5e9;
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml', tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
export const mime = (p) => TYPES[p.split('.').pop().toLowerCase()] || 'application/octet-stream';
export const extOf = (type) => ({ 'image/png': 'png', 'image/jpeg': 'jpeg', 'image/gif': 'gif', 'image/bmp': 'bmp', 'image/webp': 'webp', 'image/svg+xml': 'svg' })[type] || 'png';
const relsPath = (p) => p === '' ? '_rels/.rels' : p.replace(/([^/]*)$/, '_rels/$1.rels');
function resolve(from, target) {
  if (target.startsWith('/')) return target.slice(1);
  const a = from.split('/').slice(0, -1); for (const s of target.split('/')) { if (s === '..') a.pop(); else if (s !== '.') a.push(s); } return a.join('/');
}
function relative(from, to) { const a = from.split('/').slice(0, -1), b = to.split('/'); while (a.length && b.length > 1 && a[0] === b[0]) { a.shift(); b.shift(); } return '../'.repeat(a.length) + b.join('/'); }

export class Pkg {
  constructor(files = new Map()) { this.files = files; this._rels = new Map(); }
  static open(bytes) {
    if (bytes[0] === 0xD0 && bytes[1] === 0xCF) throw new Error('This file is locked with a password, or it is in an old format (.doc, .xls, .ppt). Open it where it was made, save it without a password as .docx, .xlsx or .pptx, and try again.');
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4B) throw new Error('This is not a Word, Excel or PowerPoint file, or it is damaged.');
    let all = 0, z; const big = (f) => { all += f.originalSize; if (all > MOST) throw new Error('This file is too big to open here.'); return !f.name.endsWith('/'); };
    try { z = unzipSync(bytes, { filter: big }); } catch (e) { throw new Error(/too big/.test(e.message) ? e.message : 'This file is damaged and does not open.'); }
    const m = new Map(); for (const k in z) m.set(k.replace(/\\/g, '/').replace(/^\//, ''), z[k]);
    if (!m.has(CT)) throw new Error('This is not a Word, Excel or PowerPoint file.');
    return new Pkg(m);
  }
  has(p) { return this.files.has(p); }
  /** A part's text. Some programs write UTF-16. */
  text(p) { const b = this.files.get(p); if (!b) return null; if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b); return strFromU8(b).replace(/^\uFEFF/, ''); }
  xml(p) { const t = this.text(p); return t === null ? null : parse(t).documentElement; }
  set(p, data, type) { this.files.set(p, typeof data === 'string' ? strToU8(data) : data); if (type) this.type(p, type); }
  remove(p) { this.files.delete(p); this.files.delete(relsPath(p)); this._rels.delete(p); const t = this.text(CT); this.files.set(CT, strToU8(t.replace(new RegExp(`<Override[^>]*PartName="/${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*/>`, 'i'), ''))); }
  type(p, type) {
    let t = this.text(CT); const name = 'PartName="/' + esc(p) + '"';
    if (type) { if (t.includes(name)) t = t.replace(new RegExp(`<Override[^>]*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^>]*/>`), ''); t = t.replace('</Types>', `<Override ${name} ContentType="${type}"/></Types>`); }
    else { const e = p.split('.').pop().toLowerCase(); if (!new RegExp(`<Default[^>]*Extension="${e}"`, 'i').test(t)) t = t.replace(/(<Types[^>]*>)/, `$1<Default Extension="${e}" ContentType="${mime(p)}"/>`); }
    this.files.set(CT, strToU8(t));
  }
  rels(p) {
    if (!this._rels.has(p)) {
      const x = this.xml(relsPath(p));
      this._rels.set(p, kids(x, 'Relationship').map((r) => { const ext = at(r, 'TargetMode') === 'External'; const target = at(r, 'Target') || ''; return { id: at(r, 'Id'), type: (at(r, 'Type') || '').split('/').pop(), full: at(r, 'Type'), target: ext ? target : resolve(p, target), ext }; }));
    }
    return this._rels.get(p);
  }
  rel(p, id) { return this.rels(p).find((r) => r.id === id) || null; }
  relOf(p, type) { return this.rels(p).find((r) => r.type === type) || null; }
  addRel(p, type, target, ext = false) {
    const l = this.rels(p), same = l.find((r) => r.type === type && r.target === target && r.ext === ext); if (same) return same.id;
    let n = l.length + 1; while (l.some((r) => r.id === 'rId' + n)) n++; l.push({ id: 'rId' + n, type, full: type.includes('/') ? type : RT + type, target, ext }); this.saveRels(p); return 'rId' + n;
  }
  dropRel(p, id) { this._rels.set(p, this.rels(p).filter((r) => r.id !== id)); this.saveRels(p); }
  saveRels(p) { this.set(relsPath(p), HEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + this.rels(p).map((r) => `<Relationship Id="${esc(r.id)}" Type="${esc(r.full)}" Target="${esc(r.ext ? r.target : p === '' ? r.target : relative(p, r.target))}"${r.ext ? ' TargetMode="External"' : ''}/>`).join('') + '</Relationships>'); }
  free(pattern) { let n = 1; while (this.files.has(pattern.replace('#', n))) n++; return pattern.replace('#', n); }
  addMedia(dir, bytes, type) { const p = this.free(`${dir}/image#.${extOf(type)}`); this.set(p, bytes); this.type(p); return p; }
  blob(p) { const b = this.files.get(p); return b ? new Blob([b], { type: mime(p) }) : null; }
  clone() { const q = new Pkg(new Map(this.files)); return q; }
  bytes() { const o = {}; const order = [CT, '_rels/.rels']; for (const k of [...order, ...[...this.files.keys()].filter((k) => !order.includes(k))]) if (this.files.has(k)) o[k] = [this.files.get(k), { level: /\.(png|jpe?g|gif|mp4|mp3|webp)$/i.test(k) ? 0 : 6 }]; return zipSync(o, { mtime: new Date() }); }
  /** Who and when, in docProps/core.xml. Makes the part if the file has none. */
  touch(title) {
    const now = new Date().toISOString().replace(/\.\d+Z/, 'Z'), r = this.relOf('', 'core-properties'), p = r ? r.target : 'docProps/core.xml';
    let t = this.text(p);
    if (!t) { t = HEAD + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title || '')}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`; this.set(p, t, 'application/vnd.openxmlformats-package.core-properties+xml'); if (!r) { const l = this.rels(''); let n = l.length + 1; while (l.some((q) => q.id === 'rId' + n)) n++; l.push({ id: 'rId' + n, type: 'core-properties', full: 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', target: p, ext: false }); this.saveRels(''); } }
    else this.set(p, t.replace(/(<dcterms:modified[^>]*>)[^<]*/, '$1' + now));
  }
}
/** A new package with the main part's link in place. */
export function fresh(main, mainType) {
  const p = new Pkg(); p.files.set(CT, strToU8(HEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>'));
  p.addRel('', 'officeDocument', main); p.type(main, mainType); return p;
}
export { ser };
