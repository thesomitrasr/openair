// Reads a Word file (.docx) into the editor's pieces and writes it back. What wasn't touched goes back exactly as it came. Own work of Timidlly.
import { Pkg, fresh, mime } from '../opc.js';
import { parse, kids, kid, at, num, onoff, deep, ser, esc, HEAD, NS, rootTag, lean } from '../xml.js';
import { readTheme, drawingColor, css as colorCss, DEFAULT_THEME } from '../color.js';
import { readChart, draw as drawChart, chartXml, CHART_TYPE, describe } from '../chart.js';
import { chartBook, themeXml } from '../sheet/xlsx.js';
import { schema, toMarks, fromMarks, px, rCss } from './schema.js';
import { readP, writeP, readR, writeR, keep, edges, shadeOf, P_ATTRS, inOrder, parseIn } from './props.js';
import { Look, Lists, readSect, DEFAULTS, readLook, mar, symbol } from './look.js';
import { mathml, mathText } from './math.js';
const n = schema.nodes, m = schema.marks, W = NS.w, DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
const T_ORDER = ['tblStyle', 'tblpPr', 'tblOverlap', 'bidiVisual', 'tblStyleRowBandSize', 'tblStyleColBandSize', 'tblW', 'jc', 'tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription', 'tblPrChange'];
const C_ORDER = ['cnfStyle', 'tcW', 'gridSpan', 'hMerge', 'vMerge', 'tcBorders', 'shd', 'noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark', 'headers', 'cellIns', 'cellDel', 'cellMerge', 'tcPrChange'];
const OK_IMG = /\.(png|jpe?g|gif|bmp|webp|svg|jfif)$/i, SKIP = new Set(['proofErr', 'lastRenderedPageBreak']);
export const EMU = 9525;

export class DocFile {
  constructor(pkg) { this.pkg = pkg; this.from = new WeakMap(); this.urls = new Map(); this.used = new Set(); this.seq = 1; this.theme = null; this.edited = new Map(); }
  static open(bytes) {
    const pkg = Pkg.open(bytes), r = pkg.relOf('', 'officeDocument'), c = new DocFile(pkg); c.main = r?.target && pkg.has(r.target) ? r.target : pkg.has('word/document.xml') ? 'word/document.xml' : null; if (!c.main) throw new Error('This is not a Word file, or it is damaged.');
    const text = pkg.text(c.main), root = parse(text).documentElement; if (root.localName !== 'document') throw new Error('This is not a Word document.'); c.root = rootTag(text); c.tag = c.root; c.strict = /purl\.oclc\.org/.test(c.root); c.prep(); const body = kid(root, 'body'); c.back = kid(root, 'background') ? keep(kid(root, 'background'), c.root) : ''; c.bg = kid(root, 'background') && /^[0-9a-f]{6}$/i.test(at(kid(root, 'background'), 'color') || '') ? at(kid(root, 'background'), 'color') : null;
    const last = kids(body, 'sectPr').pop(), blocks = c.blocks(body, c.main); c.doc = n.doc.create({ sect: last ? keep(last, c.root) : '<w:sectPr/>' }, blocks.length ? blocks : [n.p.create()]); return c;
  }
  part(type) { const r = this.pkg.relOf(this.main, type); return r && this.pkg.has(r.target) ? r.target : null; }
  prep() {
    this.lines1(); this.prep2();
  }
  /** The prefixes the pieces written here use, added to the file's own first line when missing. */
  lines1() {
    for (const k of ['w', 'r', 'wp', 'a', 'pic', 'mc']) if (!new RegExp(`\\sxmlns:${k}=`).test(this.root)) this.root = this.root.replace(/>$/, ` xmlns:${k}="${this.strict ? ({ w: 'http://purl.oclc.org/ooxml/wordprocessingml/main', r: 'http://purl.oclc.org/ooxml/officeDocument/relationships', a: 'http://purl.oclc.org/ooxml/drawingml/main', wp: 'http://purl.oclc.org/ooxml/drawingml/wordprocessingDrawing', pic: 'http://purl.oclc.org/ooxml/drawingml/picture' }[k] || NS[k]) : NS[k]}">`);
  }
  prep2() {
    const p = this.pkg, X = (t) => { const q = this.part(t); try { return q ? p.xml(q) : null; } catch { return null; } }; this.theme = readTheme(X('theme')); this.look = new Look(this); this.lists = new Lists(this); const st = X('styles'); this.look.read(st); this.lists.read(X('numbering')); this.settings = X('settings'); this.tabStop = num(at(kid(this.settings, 'defaultTabStop'), 'val'), 720) || 720; this.evenOdd = !!onoff(kid(this.settings, 'evenAndOddHeaders'));
    this.notes = { footnote: this.noteMap('footnotes'), endnote: this.noteMap('endnotes') }; this.comments = new Map(); const cp = this.part('comments'); if (cp) try { for (const e of kids(p.xml(cp), 'comment')) this.comments.set(at(e, 'id'), { who: at(e, 'author') || '', t: deep(e, 'p').map((q) => deep(q, 't').map((t) => t.textContent).join('')).join('\n') }); } catch { /* comments stay in the file */ }
  }
  noteMap(type) { const q = this.part(type), o = { part: q, all: new Map() }; if (q) try { for (const e of kids(this.pkg.xml(q))) if (!/separator|notice/i.test(at(e, 'type') || '')) o.all.set(at(e, 'id'), e); } catch { /* stays in the file */ } return o; }
  url(path) { if (!path) return null; if (!this.urls.has(path)) { const b = OK_IMG.test(path) ? this.pkg.blob(path) : null; this.urls.set(path, b ? URL.createObjectURL(b) : null); } return this.urls.get(path); }
  dispose() { for (const u of this.urls.values()) if (u) URL.revokeObjectURL(u); this.urls.clear(); }

  /** Runs a job with the first line of another part (a header, the notes), because each part has its own prefixes. */
  within(root, f) { const was = [this.root, this.part_]; this.root = root; try { return f(); } finally { [this.root, this.part_] = was; } }
  rootOf(path) { const was = this.root; this.root = rootTag(this.pkg.text(path)); this.lines1(); const r = this.root; this.root = was; return r; }
  /** A header or footer as a document: {doc, path, head, root}. Changed ones are kept in this.edited. */
  partDoc(id, head) { const r = this.pkg.rel(this.main, id); if (!r || !this.pkg.has(r.target)) return null; const path = r.target; if (this.edited.has(path)) return this.edited.get(path); this.partsRead ||= new Map(); if (!this.partsRead.has(path)) { let o = null; try { const root = this.rootOf(path); o = this.within(root, () => { const l = this.blocks(this.pkg.xml(path), path); return { doc: n.doc.create(null, l.length ? l : [n.p.create()]), path, head, root }; }); } catch { /* it stays in the file */ } this.partsRead.set(path, o); } return this.partsRead.get(path); }
  noteDoc(f) { const [kind, id] = f.split(':'), q = this.notes[kind], e = q?.all.get(id); if (!e) return null; try { return this.within(this.rootOf(q.part), () => { const l = this.blocks(e, q.part), nr = q.nr?.get(id); const p = l[0]; if (p?.type === n.p && nr) { const kidsNow = []; p.forEach((k) => kidsNow.push(k.type === n.rawi && k.attrs.kind === 'noteref' ? schema.text(String(nr), [m.va.create({ v: 'superscript' })]) : k)); l[0] = n.p.create(p.attrs, kidsNow); } return n.doc.create(null, l.length ? l : [n.p.create()]); }); } catch { return null; } }
  addImage(bytes, type) { const same = [...this.pkg.files].find(([k, b]) => k.startsWith('word/media/') && b.length === bytes.length && b.every((v, i) => v === bytes[i])); return same ? same[0] : this.pkg.addMedia('word/media', bytes, type); }
  imgHtml(k) { const a = k.attrs, b = a.media && this.pkg.files.get(a.media); if (!b || !OK_IMG.test(a.media)) return ''; let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return `<img src="data:${mime(a.media)};base64,${btoa(s)}" width="${Math.round(a.w)}" height="${Math.round(a.h)}" alt="${esc(a.alt)}">`; }

  // ---------- reading blocks
  blocks(e, part) {
    const out = [], add = (node, src) => { if (src) this.from.set(node, src); out.push(node); };
    for (const k of kids(e)) switch (k.localName) {
      case 'p': add(this.para(k, part), k); break;
      case 'tbl': { const t = this.table(k, part); add(t || n.rawb.create({ xml: keep(k, this.root), show: 'A table that can\'t be shown here. It stays in the file.' }), k); break; }
      case 'sectPr': case 'tcPr': case 'sdtPr': break;
      case 'sdt': { const c = kid(k, 'sdtContent'), l = c ? this.blocks(c, part) : []; if (l.length) add(n.wrapb.create({ open: `<w:sdt>${kids(k).filter((q) => q !== c).map((q) => keep(q, this.root)).join('')}<w:sdtContent>`, close: '</w:sdtContent></w:sdt>' }, l), k); else add(n.rawb.create({ xml: keep(k, this.root) }), k); break; }
      case 'customXml': case 'ins': case 'del': case 'moveTo': case 'moveFrom': { const l = this.blocks(k, part); if (l.length) { const shell = k.cloneNode(false), pr = kid(k, 'customXmlPr'); let s = keep(shell, this.root); s = s.replace(/\/>$/, '>').replace(/<\/[^>]+>$/, '') + (pr ? keep(pr, this.root) : ''); add(n.wrapb.create({ open: s, close: `</${k.nodeName}>` }, l), k); } else add(n.rawb.create({ xml: keep(k, this.root) }), k); break; }
      default: if (SKIP.has(k.localName)) break; add(n.rawb.create({ xml: keep(k, this.root), show: k.localName === 'altChunk' ? 'A part made by another program. It stays in the file.' : '' }), k);
    }
    return out;
  }
  para(e, part) { const pr = kid(e, 'pPr'), o = readP(pr, this), a = {}; for (const k of [...P_ATTRS, 'tabs', 'bdr', 'olvl', 'raw']) if (o[k] !== undefined && o[k] !== null) a[k] = o[k]; const st = { field: null }; return n.p.create(a, this.inline(e, part, [], 0, st)); }
  text(s, marks) { return s ? [schema.text(s, marks)] : []; }
  hidden(xml, marks, x) { return n.rawi.create({ xml, ...x }, null, marks); }
  /** Pieces of one line of text. boxes: the containers around them, as marks. */
  inline(e, part, boxes, d, st) {
    const out = [], l = kids(e); for (let i = 0; i < l.length; i++) {
      const k = l[i], N = k.localName; if (N === 'pPr' || SKIP.has(N) || N === 'sdtPr' || N === 'smartTagPr' || N === 'customXmlPr') continue;
      if (N === 'r') { const f = this.pageField(l, i); if (f) { out.push(n.rawi.create({ xml: l.slice(i, f.end + 1).map((q) => keep(q, this.root)).join(''), kind: 'field', show: f.show, f: f.code }, null, [...boxes, ...toMarks(f.r)])); i = f.end; continue; } out.push(...this.run(k, part, boxes)); continue; }
      const wrap = (open, close, kind, inner, who) => { const b = m.box.create({ id: this.seq++, kind, open, close, d, who: who || null }), c = this.inline(inner || k, part, [...boxes, b], d + 1, st); if (c.length) out.push(...c); else out.push(this.hidden(keep(k, this.root), boxes)); };
      const shell = () => keep(k.cloneNode(false), this.root).replace(/\/>$/, '>').replace(/<\/[^>]+>$/, ''), by = () => (at(k, 'author') || '') + (at(k, 'date') ? ', ' + at(k, 'date').slice(0, 10) : '');
      switch (N) {
        case 'hyperlink': { const id = at(k, 'id'), r = id && this.pkg.rel(part, id), xa = {}; for (const t of k.attributes) if (t.prefix !== 'xmlns' && t.name !== 'xmlns' && !['anchor', 'id'].includes(t.localName)) xa[t.name] = t.value; const L = m.link.create({ href: r?.target || null, anchor: at(k, 'anchor'), xa: Object.keys(xa).length ? xa : null, id: this.seq++, d }), c = this.inline(k, part, [...boxes, L], d + 1, st); if (c.length) out.push(...c); else out.push(this.hidden(keep(k, this.root), boxes)); break; }
        case 'ins': case 'moveTo': wrap(shell(), `</${k.nodeName}>`, 'ins', null, 'Added by ' + by()); break; case 'del': case 'moveFrom': wrap(shell(), `</${k.nodeName}>`, 'del', null, 'Taken out by ' + by()); break;
        case 'smartTag': case 'customXml': case 'dir': case 'bdo': { const pr = kid(k, N + 'Pr'); wrap(shell() + (pr ? keep(pr, this.root) : ''), `</${k.nodeName}>`, 'box'); break; }
        case 'fldSimple': { const code = (at(k, 'instr') || '').trim(), w = /^\w+/.exec(code)?.[0].toUpperCase(); if (PAGEY.test(w)) { out.push(n.rawi.create({ xml: keep(k, this.root), kind: 'field', show: deep(k, 't').map((t) => t.textContent).join(''), f: w }, null, [...boxes, ...toMarks(readR(kid(k, 'r', 'rPr'), this))])); break; } wrap(shell(), `</${k.nodeName}>`, 'box'); break; }
        case 'sdt': { const c = kid(k, 'sdtContent'); if (c) wrap(`<w:sdt>${kids(k).filter((q) => q !== c).map((q) => keep(q, this.root)).join('')}<w:sdtContent>`, '</w:sdtContent></w:sdt>', 'sdt', c); else out.push(this.hidden(keep(k, this.root), boxes)); break; }
        case 'oMath': case 'oMathPara': out.push(this.hidden(keep(k, this.root), boxes, { kind: 'math', show: mathText(k) })); break;
        default: out.push(this.hidden(keep(k, this.root), boxes));
      }
    } return out;
  }
  /** A field such as the page number that sits whole in this line: one piece. */
  pageField(l, i) { if (at(kid(l[i], 'fldChar'), 'fldCharType') !== 'begin') return null; let code = '', show = '', sep = false, r = readR(kid(l[i], 'rPr'), this); for (let j = i; j < Math.min(l.length, i + 40); j++) { if (l[j].localName !== 'r') { if (SKIP.has(l[j].localName)) continue; return null; } for (const q of kids(l[j])) { const t = q.localName === 'fldChar' ? at(q, 'fldCharType') : null; if (t === 'begin' && j > i) return null; if (t === 'separate') { sep = true; if (!PAGEY.test(code.trim().split(/\s/)[0].toUpperCase())) return null; } if (q.localName === 'instrText') code += q.textContent; if (q.localName === 't' && sep) { show += q.textContent; r = readR(kid(l[j], 'rPr'), this); } if (t === 'end') { const w = code.trim().split(/\s/)[0].toUpperCase(); return PAGEY.test(w) ? { end: j, code: w, show, r } : null; } } } return null; }
  run(e, part, boxes) {
    const rp = kid(e, 'rPr'), o = readR(rp, this), marks = [...boxes, ...toMarks(o)], out = [], raw = (k, x) => this.hidden(`<w:r>${rp ? keep(rp, this.root) : ''}${keep(k, this.root)}</w:r>`, marks, x); let s = ''; const flush = () => { if (s) out.push(schema.text(s, marks)); s = ''; };
    for (const k of kids(e)) switch (k.localName) {
      case 'rPr': case 'lastRenderedPageBreak': break; case 't': case 'delText': s += k.textContent.replace(/[\r\n\t]+/g, ' ').replace(BADTEXT, ''); break; case 'noBreakHyphen': s += '\u2011'; break; case 'softHyphen': s += '\u00AD'; break;
      case 'tab': flush(); out.push(n.tab.create(null, null, marks)); break; case 'ptab': flush(); out.push(n.tab.create({ xml: keep(k, this.root) }, null, marks)); break; case 'cr': flush(); out.push(n.br.create(null, null, marks)); break;
      case 'br': { flush(); const t = at(k, 'type'); out.push(t === 'page' || t === 'column' ? n.pb.create({ kind: t }, null, marks) : n.br.create({ clear: at(k, 'clear') }, null, marks)); break; }
      case 'sym': flush(); out.push(raw(k, { kind: 'sym', show: symbol(parseInt(at(k, 'char') || '0', 16), at(k, 'font')) })); break;
      case 'drawing': case 'pict': case 'object': case 'AlternateContent': { flush(); const d = this.drawing(k, part); out.push(d ? n.draw.create(d, null, marks) : raw(k)); break; }
      case 'footnoteReference': case 'endnoteReference': { flush(); const kind = k.localName.replace('Reference', ''), id = at(k, 'id'), all = this.notes[kind]; if (all && !all.nr) all.nr = new Map(); if (all && !all.nr.has(id)) all.nr.set(id, all.nr.size + 1); const v = all?.nr.get(id) || '*'; out.push(raw(k, { kind: 'note', show: kind === 'endnote' ? ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'][v] || String(v) : String(v), f: kind + ':' + id })); break; }
      case 'footnoteRef': case 'endnoteRef': flush(); out.push(raw(k, { kind: 'noteref' })); break;
      case 'commentReference': { flush(); const q = this.comments.get(at(k, 'id')); out.push(raw(k, q ? { kind: 'comment', show: '', f: q.who + ': ' + q.t } : {})); break; }
      case 'ruby': flush(); out.push(raw(k, { kind: 'sym', show: deep(kid(k, 'rubyBase'), 't').map((t) => t.textContent).join('') })); break;
      default: flush(); out.push(raw(k));
    } flush(); return out;
  }

  // ---------- pictures, charts and shapes
  drawing(k, part) {
    const xml = keep(k, this.root); let e = k; if (k.localName === 'AlternateContent') { const ch = kid(k, 'Choice'); e = ch && kids(ch)[0] || kids(kid(k, 'Fallback'))[0]; if (!e) return null; } if (e.localName === 'pict' || e.localName === 'object') return this.vml(e, part, xml); if (e.localName !== 'drawing') return null;
    const box = kid(e, 'inline') || kid(e, 'anchor'); if (!box) return null; const ext = kid(box, 'extent'), w = num(at(ext, 'cx')) / EMU, h = num(at(ext, 'cy')) / EMU, doc = kid(box, 'docPr'), o = { xml, w: +w.toFixed(2), h: +h.toFixed(2), alt: at(doc, 'descr') || at(doc, 'title') || '', pos: box.localName === 'anchor' ? place(box) : null }, g = kid(box, 'graphic', 'graphicData'); const pic = kid(g, 'pic');
    if (pic) { const b = kid(pic, 'blipFill', 'blip'), id = at(b, 'embed'), r = id && this.pkg.rel(part, id), s = kid(pic, 'blipFill', 'srcRect'), rot = num(at(kid(pic, 'spPr', 'xfrm'), 'rot')) / 60000; return { ...o, kind: 'image', media: r && !r.ext ? r.target : null, rot, crop: s && ['t', 'r', 'b', 'l'].some((q) => num(at(s, q))) ? ['t', 'r', 'b', 'l'].map((q) => num(at(s, q)) / 1000) : null }; }
    const ch = kid(g, 'chart'); if (ch) { const r = this.pkg.rel(part, at(ch, 'id')); try { const M = r && readChart(this.pkg.xml(r.target), this.theme); if (M) return { ...o, kind: 'chart', data: { chart: M } }; } catch { /* shown as a box */ } return { ...o, kind: 'other', data: { t: 'Chart' } }; }
    const sh = this.shape(g, part, w, h); return { ...o, kind: 'shape', data: sh };
  }
  shape(g, part, w, h) {
    const list = deep(g, 'wsp').concat(deep(g, 'pic').filter((q) => q.parentNode.localName !== 'graphicData')); if (!list.length) return { t: /diagram/i.test(ser(g).slice(0, 400)) ? 'Drawing with boxes (SmartArt)' : 'Drawing' }; const G = kid(g, 'wgp') || kid(g, 'wpc'), X = kid(kid(G, 'grpSpPr'), 'xfrm'), co = kid(X, 'chOff'), ce = kid(X, 'chExt'), kx = G && ce && num(at(ce, 'cx')) ? w * EMU / num(at(ce, 'cx')) : 1, ky = G && ce && num(at(ce, 'cy')) ? h * EMU / num(at(ce, 'cy')) : 1;
    return { list: list.map((s) => { const sp = kid(s, 'spPr'), x = kid(sp, 'xfrm'), off = kid(x, 'off'), ex = kid(x, 'ext'), st = kid(s, 'style'), fr = kid(st, 'fillRef'), lr = kid(st, 'lnRef'), ln = kid(sp, 'ln'), nofill = kid(sp, 'noFill'), fill = nofill ? null : kid(sp, 'solidFill') ? drawingColor(kid(sp, 'solidFill'), this.theme) : kid(sp, 'gradFill') ? drawingColor(kid(sp, 'gradFill', 'gsLst', 'gs'), this.theme) : fr && num(at(fr, 'idx')) ? drawingColor(fr, this.theme) : null, line = kid(ln, 'noFill') ? null : kid(ln, 'solidFill') ? drawingColor(kid(ln, 'solidFill'), this.theme) : lr && num(at(lr, 'idx')) ? drawingColor(lr, this.theme) : null, tx = kid(s, 'txbx', 'txbxContent'), bp = kid(s, 'bodyPr'), ins = (q, d) => num(at(bp, q), d) / EMU, b = s.localName === 'pic' ? kid(s, 'blipFill', 'blip') : null, r = b && this.pkg.rel(part, at(b, 'embed')), fnt = kid(st, 'fontRef');
      return { x: G ? (num(at(off, 'x')) - num(at(co, 'x'))) * kx / EMU : 0, y: G ? (num(at(off, 'y')) - num(at(co, 'y'))) * ky / EMU : 0, w: G ? num(at(ex, 'cx')) * kx / EMU : w, h: G ? num(at(ex, 'cy')) * ky / EMU : h, geo: at(kid(sp, 'prstGeom'), 'prst') || (b ? 'rect' : 'rect'), fill: fill ? colorCss(fill) : null, line: line ? colorCss(line) : null, lw: num(at(ln, 'w'), 9525) / EMU, rot: num(at(x, 'rot')) / 60000, pad: [ins('tIns', 45720), ins('rIns', 91440), ins('bIns', 45720), ins('lIns', 91440)], anchor: at(bp, 'anchor') || 't', ink: fnt && drawingColor(fnt, this.theme) ? colorCss(drawingColor(fnt, this.theme)) : null, media: r && !r.ext ? r.target : null, body: tx ? n.doc.create(null, this.blocks(tx, part).concat(tx.children.length ? [] : [n.p.create()])).toJSON() : null }; }) };
  }
  vml(e, part, xml) {
    const s = deep(e, 'shape').concat(deep(e, 'rect'), deep(e, 'roundrect'), deep(e, 'oval'))[0]; if (!s) return deep(e, 'line').length ? { xml, kind: 'other', w: 200, h: 2, data: { t: '' } } : null; const st = Object.fromEntries((at(s, 'style') || '').split(';').map((q) => q.split(':').map((v) => v.trim())).filter((q) => q[1])), len = (v) => { const q = /^(-?[\d.]+)(pt|in|px|cm|mm)?$/.exec(v || ''); return q ? q[1] * ({ pt: 4 / 3, in: 96, px: 1, cm: 37.8, mm: 3.78 }[q[2]] || 1) : 0; };
    const o = { xml, w: +(len(st.width) || 120).toFixed(1), h: +(len(st.height) || 60).toFixed(1), alt: at(s, 'alt') || '', pos: st.position === 'absolute' ? { x: len(st['margin-left']), y: len(st['margin-top']), rx: 'column', ry: 'paragraph', wrap: deep(s, 'wrap').length ? at(deep(s, 'wrap')[0], 'type') || 'square' : 'none', back: parseInt(st['z-index'] || '0', 10) < 0 } : null }, im = deep(s, 'imagedata')[0], id = im && (at(im, 'r:id') || at(im, 'id')), r = id && this.pkg.rel(part, id); if (r && !r.ext) return { ...o, kind: 'image', media: r.target };
    const tx = deep(s, 'txbxContent')[0]; if (at(s, 'hralign') !== null || at(s, 'hr') !== null) return { ...o, kind: 'shape', w: o.w > 10 ? o.w : 600, h: Math.max(1, o.h), data: { list: [{ x: 0, y: 0, w: o.w > 10 ? o.w : 600, h: 2, geo: 'rect', fill: at(s, 'fillcolor') || '#999', line: null, lw: 0, rot: 0, pad: [0, 0, 0, 0] }] } }; const wa = deep(s, 'textpath')[0]; if (wa) return { ...o, kind: 'other', data: { t: at(wa, 'string') || 'Text art' } };
    return { ...o, kind: 'shape', data: { list: [{ x: 0, y: 0, w: o.w, h: o.h, geo: s.localName === 'oval' ? 'ellipse' : s.localName === 'roundrect' ? 'roundRect' : 'rect', fill: at(s, 'filled') === 'f' ? null : (at(s, 'fillcolor') || '#fff').split(' ')[0], line: at(s, 'stroked') === 'f' ? null : (at(s, 'strokecolor') || '#000').split(' ')[0], lw: 1, rot: 0, pad: [4.8, 9.6, 4.8, 9.6], anchor: 't', body: tx ? n.doc.create(null, this.blocks(tx, part)).toJSON() : null }] } };
  }

  // ---------- tables
  table(e, part) {
    const pr = kid(e, 'tblPr'), flat = (x, name) => kids(x).flatMap((k) => (k.localName === name ? [k] : ['sdt', 'customXml', 'ins', 'del'].includes(k.localName) ? flat(k.localName === 'sdt' ? kid(k, 'sdtContent') : k, name) : [])), trs = flat(e, 'tr'); if (!trs.length) return null; let grid = kids(kid(e, 'tblGrid'), 'gridCol').map((g) => num(at(g, 'w')));
    const a = { raw: kids(pr).filter((k) => !['tblStyle', 'jc', 'tblInd', 'tblLook', 'tblW'].includes(k.localName)).map((k) => [k.localName, keep(k, this.root)]), style: at(kid(pr, 'tblStyle'), 'val'), jc: at(kid(pr, 'jc'), 'val'), ind: at(kid(pr, 'tblInd'), 'type') === 'dxa' || kid(pr, 'tblInd') ? num(at(kid(pr, 'tblInd'), 'w')) : null, look: pr ? readLook(kid(pr, 'tblLook')) : null, bdr: kid(pr, 'tblBorders') ? edges(kid(pr, 'tblBorders'), this.theme) : null, mar: kid(pr, 'tblCellMar') ? mar(kid(pr, 'tblCellMar')) : null, w: kid(pr, 'tblW') ? { w: at(kid(pr, 'tblW'), 'w'), type: at(kid(pr, 'tblW'), 'type') || 'dxa' } : null }; if (!a.raw.length) a.raw = null;
    // where each cell sits
    const rows = trs.map((tr) => { const tp = kid(tr, 'trPr'); let c = num(at(kid(tp, 'gridBefore'), 'val')); const before = c, cells = flat(tr, 'tc').map((tc) => { const p = kid(tc, 'tcPr'), span = Math.max(1, Math.min(200, num(at(kid(p, 'gridSpan'), 'val'), 1))), vm = kid(p, 'vMerge'), o = { tc, p, c, span, vm: vm ? at(vm, 'val') || 'continue' : null, w: at(kid(p, 'tcW'), 'type') === 'dxa' || !at(kid(p, 'tcW'), 'type') ? num(at(kid(p, 'tcW'), 'w')) : 0, rows: 1 }; c += span; return o; }); return { tr, tp, before, cells, end: c }; }), C = Math.max(1, ...rows.map((r) => r.end));
    while (grid.length < C) grid.push(0); grid = grid.slice(0, C); if (grid.some((g) => g < 40)) { const w = Array(C).fill(0); for (const r of rows) for (const q of r.cells) if (q.span === 1 && q.w > w[q.c]) w[q.c] = q.w; const have = grid.map((g, i) => (g >= 40 ? g : w[i])), left = have.filter((g) => !g).length, sum = have.reduce((x, y) => x + y, 0); grid = have.map((g) => g || Math.max(300, Math.round((9000 - Math.min(sum, 8000)) / Math.max(1, left)))); }
    const open = new Array(C).fill(null); for (const r of rows) { const was = open.slice(); for (let i = 0; i < C; i++) if (!r.cells.some((q) => q.c <= i && i < q.c + q.span)) open[i] = null; r.cells = r.cells.filter((q) => { const o = was[q.c]; if (q.vm === 'continue' && o && o.c === q.c && o.span === q.span) { o.rows++; return false; } for (let i = q.c; i < q.c + q.span; i++) open[i] = q.vm ? q : null; return true; }); }
    // every place is filled, so the grid stays whole
    const R = rows.length, map = rows.map(() => new Array(C).fill(false)); rows.forEach((r, y) => { for (const q of r.cells) for (let j = y; j < Math.min(R, y + q.rows); j++) for (let i = q.c; i < q.c + q.span; i++) map[j][i] = true; });
    const cw = (c, s) => grid.slice(c, c + s).map((g) => Math.max(4, Math.round(g / 15))), out = rows.map((r, y) => { const list = r.cells.map((q) => { const p = q.p, node = n.table_cell.create({ colspan: q.span, rowspan: q.rows, colwidth: cw(q.c, q.span), raw: kids(p).filter((k) => !['tcW', 'gridSpan', 'vMerge', 'shd', 'vAlign'].includes(k.localName)).map((k) => [k.localName, keep(k, this.root)]), sh: kid(p, 'shd') ? shadeOf(kid(p, 'shd'), this.theme) || 'none' : null, va: at(kid(p, 'vAlign'), 'val'), bdr: kid(p, 'tcBorders') ? edges(kid(p, 'tcBorders'), this.theme) : null, mar: kid(p, 'tcMar') ? mar(kid(p, 'tcMar')) : null }, this.full(q.tc, part)); this.from.set(node, q.tc); return [q.c, node]; }); for (let i = 0; i < C; i++) if (!map[y][i]) list.push([i, n.table_cell.create({ ghost: true, colwidth: cw(i, 1) }, [n.p.create()])]); list.sort((x, z) => x[0] - z[0]);
      const h = kid(r.tp, 'trHeight'), row = n.table_row.create({ raw: kids(r.tp).filter((k) => !['trHeight', 'tblHeader', 'gridBefore', 'gridAfter', 'wBefore', 'wAfter'].includes(k.localName)).map((k) => [k.localName, keep(k, this.root)]), h: h ? num(at(h, 'val')) : null, hr: at(h, 'hRule'), head: onoff(kid(r.tp, 'tblHeader')), ex: kid(r.tr, 'tblPrEx') ? keep(kid(r.tr, 'tblPrEx'), this.root) : null }, list.map((x) => x[1])); this.from.set(row, r.tr); return row; });
    if (!out[0].childCount) return null; return n.table.create(a, out);
  }
  full(e, part) { const l = this.blocks(e, part); return l.length ? l : [n.p.create()]; }

  // ---------- writing
  node(k) { const e = this.from.get(k); return e ? keep(e, this.root) : null; }
  write(frag) { let s = ''; frag.forEach((k) => { s += this.block(k); }); return s; }
  block(k) {
    const had = this.node(k); if (had) return had; const a = k.attrs; switch (k.type.name) {
      case 'p': return `<w:p>${writeP(a, this)}${this.line(k)}</w:p>`; case 'wrapb': return a.open + this.write(k.content) + a.close; case 'rawb': return a.xml;
      case 'table': return this.tableXml(k); default: return '';
    }
  }
  line(p) {
    // runs, with the containers they sit in opened and closed around them
    let s = '', open = [], run = null, inner = ''; const flush = () => { if (run !== null) { s += inner ? `<w:r>${run}${inner}</w:r>` : ''; run = null; inner = ''; } }, close = (to) => { while (open.length > to) s += open.pop().close; };
    p.forEach((k) => {
      const want = k.marks.filter((q) => q.type.name === 'box' || q.type.name === 'link').sort((x, y) => x.attrs.d - y.attrs.d); let i = 0; while (i < open.length && i < want.length && open[i].mark.eq(want[i])) i++; if (i < open.length || i < want.length) { flush(); close(i); for (; i < want.length; i++) { const q = want[i], a = q.attrs; let o, c; if (q.type.name === 'box') { o = a.open; c = a.close; } else { const id = a.href ? this.pkg.addRel(this.part_ || this.main, 'hyperlink', a.href, true) : null; o = `<w:hyperlink${id ? ` r:id="${id}"` : ''}${a.anchor ? ` w:anchor="${esc(a.anchor)}"` : ''}${Object.entries(a.xa || {}).map(([x, v]) => ` ${x}="${esc(v)}"`).join('')}${a.xa ? '' : ' w:history="1"'}>`; c = '</w:hyperlink>'; } s += o; open.push({ mark: q, close: c }); } }
      if (k.type.name === 'rawi') { flush(); s += k.attrs.xml; return; } const pr = writeR(fromMarks(k.marks), this), del = want.some((q) => q.attrs.kind === 'del' && /^<w:del/.test(q.attrs.open)); if (run !== pr) { flush(); run = pr; } inner += this.piece(k, del);
    }); flush(); close(0); return s;
  }
  piece(k, del) {
    const a = k.attrs; switch (k.type.name) {
      case 'text': { let s = ''; for (const q of k.text.split(/(\u2011|\u00AD)/)) if (q) s += q === '\u2011' ? '<w:noBreakHyphen/>' : q === '\u00AD' ? '<w:softHyphen/>' : `<w:${del ? 'delText' : 't'}${/^\s|\s$|\s\s/.test(q) ? ' xml:space="preserve"' : ''}>${esc(q)}</w:${del ? 'delText' : 't'}>`; return s; }
      case 'tab': return a.xml || '<w:tab/>'; case 'br': return `<w:br${a.clear ? ` w:type="textWrapping" w:clear="${esc(a.clear)}"` : ''}/>`; case 'pb': return `<w:br w:type="${a.kind}"/>`; case 'draw': return a.xml || this.newDraw(k); default: return '';
    }
  }
  tableXml(t) {
    const a = t.attrs, first = []; t.child(0).forEach((c) => first.push(...(c.attrs.colwidth || Array(c.attrs.colspan).fill(null)))); let grid = first.map((v) => (v ? v * 15 : 0)); t.forEach((r) => { let i = 0; if (r.childCount && grid.some((g) => !g)) r.forEach((c) => { (c.attrs.colwidth || []).forEach((v, j) => { if (v && !grid[i + j] && i + j < grid.length) grid[i + j] = v * 15; }); i += c.attrs.colspan; }); }); grid = grid.map((g) => g || Math.round(9000 / grid.length)); const C = grid.length, L = a.look, total = grid.reduce((x, y) => x + y, 0);
    const l = [...(a.raw || [])]; if (a.style) { l.push(['tblStyle', `<w:tblStyle w:val="${esc(a.style)}"/>`]); this.used.add(a.style); } if (a.jc) l.push(['jc', `<w:jc w:val="${a.jc}"/>`]); if (a.ind !== null) l.push(['tblInd', `<w:tblInd w:w="${a.ind}" w:type="dxa"/>`]); l.push(['tblW', a.w && a.w.type !== 'dxa' ? `<w:tblW w:w="${esc(a.w.w)}" w:type="${a.w.type}"/>` : `<w:tblW w:w="${total}" w:type="dxa"/>`]);
    if (L) { const v = ['firstRow', 'lastRow', 'firstColumn', 'lastColumn', 'noHBand', 'noVBand'].reduce((x, k, i) => x | (L[k] ? 0x20 << i : 0), 0); l.push(['tblLook', `<w:tblLook w:val="${v.toString(16).toUpperCase().padStart(4, '0')}"${Object.entries(L).map(([k, q]) => ` w:${k}="${q ? 1 : 0}"`).join('')}/>`]); }
    let s = `<w:tbl><w:tblPr>${inOrder(l, T_ORDER)}</w:tblPr><w:tblGrid>${grid.map((g) => `<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>`; const busy = new Array(C).fill(null);
    t.forEach((r) => {
      const had = this.node(r), cells = []; let c = 0; const cont = () => { while (c < C && busy[c]) { const q = busy[c]; cells.push({ ...q, cont: true, c }); q.left--; const span = q.span; if (!q.left) for (let i = c; i < c + span; i++) busy[i] = null; c += span; } }; r.forEach((k) => { cont(); const w = k.attrs, span = w.colspan; cells.push({ k, span, c }); if (w.rowspan > 1) { const q = { k, span, left: w.rowspan - 1 }; for (let i = c; i < c + span; i++) busy[i] = q; } c += span; }); cont(); if (had) { s += had; return; }
      let before = 0, after = 0; while (cells[0]?.k.attrs.ghost && !cells[0].cont) before += cells.shift().span; while (cells.at(-1)?.k.attrs.ghost && !cells.at(-1).cont) after += cells.pop().span; const A = r.attrs, rp = [...(A.raw || []).map((q) => q[1]), before ? `<w:gridBefore w:val="${before}"/>` : '', after ? `<w:gridAfter w:val="${after}"/>` : '', A.h ? `<w:trHeight w:val="${A.h}"${A.hr ? ` w:hRule="${A.hr}"` : ''}/>` : '', A.head ? '<w:tblHeader/>' : ''].join('');
      s += `<w:tr>${A.ex || ''}${rp ? `<w:trPr>${rp}</w:trPr>` : ''}${cells.map((q) => { const x = q.k.attrs, w = grid.slice(q.c, q.c + q.span).reduce((u, v) => u + v, 0), had2 = !q.cont && x.rowspan === 1 && this.node(q.k); if (had2) return had2; const cl = [...(x.raw || []), ['tcW', `<w:tcW w:w="${w}" w:type="dxa"/>`]]; if (q.span > 1) cl.push(['gridSpan', `<w:gridSpan w:val="${q.span}"/>`]); if (q.cont) cl.push(['vMerge', '<w:vMerge/>']); else if (x.rowspan > 1) cl.push(['vMerge', '<w:vMerge w:val="restart"/>']); if (x.sh) cl.push(['shd', `<w:shd w:val="clear" w:color="auto" w:fill="${x.sh === 'none' ? 'auto' : x.sh}"/>`]); if (x.va) cl.push(['vAlign', `<w:vAlign w:val="${x.va}"/>`]); let body = q.cont ? '<w:p/>' : this.write(q.k.content); if (!q.cont && q.k.lastChild.type !== n.p) body += '<w:p/>'; return `<w:tc><w:tcPr>${inOrder(cl, C_ORDER)}</w:tcPr>${body}</w:tc>`; }).join('')}</w:tr>`;
    }); return s + '</w:tbl>';
  }
  /** A picture or chart put in here, as the file writes it. Kept, so saving twice makes no second copy. */
  newDraw(k) {
    const a = k.attrs, cx = Math.round(a.w * EMU), cy = Math.round(a.h * EMU), id = 9000 + this.seq++, part = this.part_ || this.main; let g; this.drawn ||= new WeakMap(); const had = this.drawn.get(k); if (had?.part === part) return had.xml;
    if (a.kind === 'chart') { const ch = this.pkg.free('word/charts/chartOA#.xml'), bk = this.pkg.free('word/embeddings/chartOA#.xlsx'); const b = chartBook(a.data.chart); this.pkg.set(bk, b.bytes); this.pkg.type(bk); this.pkg.set(ch, ' ', CHART_TYPE); const rid = this.pkg.addRel(ch, 'package', bk); this.pkg.set(ch, chartXml(b.model || a.data.chart, this.theme, rid)); g = `<a:graphicData uri="${NS.c}"><c:chart xmlns:c="${NS.c}" r:id="${this.pkg.addRel(part, 'chart', ch)}"/></a:graphicData>`; }
    else if (a.media) g = `<a:graphicData uri="${NS.pic}"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${this.pkg.addRel(part, 'image', a.media)}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData>`; else return '';
    const xml = around(a, id, `<a:graphic>${g}</a:graphic>`, cx, cy); this.drawn.set(k, { part, xml }); return xml;
  }
  /** Saves everything as .docx bytes. doc: the document now; parts: headers and footers that changed, path -> blocks. */
  bytes(doc) {
    const p = this.pkg; this.used = new Set(); this.part_ = this.main; const body = this.write(doc.content); p.set(this.main, HEAD + this.root + this.back + `<w:body>${body}${doc.attrs.sect || ''}</w:body></${this.root.match(/^<([\w.-]+:)?/)[1] || ''}document>`);
    for (const [path, d] of this.edited) { const t = d.head ? 'hdr' : 'ftr'; this.within(d.root, () => { this.part_ = path; p.set(path, HEAD + d.root + this.write(d.doc.content) + `</${/^<([\w.-]+:)?/.exec(d.root)[1] || ''}${t}>`, DOCX + (d.head ? 'header' : 'footer') + '+xml'); }); } this.part_ = this.main;
    this.saveLooks(); this.saveLists(); p.touch(); const t = p.text('[Content_Types].xml'); if (/template\.main\+xml|macroEnabled/.test(t) && !this.macro) p.type(this.main, DOCX + 'document.main+xml'); return p.bytes();
  }
  saveLooks() {
    const p = this.pkg; let path = this.part('styles'); const add = [...this.used].filter((id) => this.look.extra.has(id)), all = new Set(); const need = (id) => { if (!id || all.has(id) || !this.look.extra.has(id)) return; all.add(id); const s = this.look.styles.get(id); need(s?.based); need(s?.next); }; add.forEach(need); if (!path) { path = 'word/styles.xml'; p.set(path, HEAD + `<w:styles xmlns:w="${this.strict ? W : W}"></w:styles>`, DOCX + 'styles+xml'); p.addRel(this.main, 'styles', path); }
    let t = p.text(path); const pre = /<(\w+:)?styles[\s>]/.exec(t)?.[1]; if (this.lookNew) t = t.replace(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/, () => this.lookNew); if (all.size) { let x = [...all].map((id) => DEFAULTS[id]).join(''); if (pre !== 'w:') x = x.replace(/<w:style /g, `<w:style xmlns:w="${this.root.match(/xmlns:w="([^"]*)"/)[1]}" `); t = t.replace(/<\/(\w+:)?styles>\s*$/, (q) => x + q).replace(/<((\w+:)?styles)([^>]*)\/>\s*$/, (q, a, b, r) => `<${a}${r}>${x}</${a}>`); for (const id of all) this.look.extra.delete(id); } p.set(path, t);
  }
  saveLists() { const L = this.lists, p = this.pkg; if (!L.added.nums && !L.added.abs) return; let path = this.part('numbering'); if (!path) { path = 'word/numbering.xml'; p.set(path, HEAD + `<w:numbering xmlns:w="${this.root.match(/xmlns:w="([^"]*)"/)[1]}"></w:numbering>`, DOCX + 'numbering+xml'); p.addRel(this.main, 'numbering', path); } let t = p.text(path).replace(/<((\w+:)?numbering)([^>]*)\/>\s*$/, '<$1$3></$1>'); const i = t.search(/<w:num[ >]/), tail = t.search(/<w:numIdMacAtCleanup/), end = tail >= 0 ? tail : t.lastIndexOf('</'); t = t.slice(0, end) + L.added.nums + t.slice(end); const j = i >= 0 ? i : end; t = t.slice(0, j) + L.added.abs + t.slice(j); p.set(path, t); L.added = { abs: '', nums: '' }; }
}
const BADTEXT = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, PAGEY = /^(PAGE|NUMPAGES|SECTIONPAGES)$/;
export function around(a, id, graphic, cx, cy) {
  const pr = `<wp:docPr id="${id}" name="Picture ${id}"${a.alt ? ` descr="${esc(a.alt)}"` : ''}/><wp:cNvGraphicFramePr/>`; if (!a.pos) return `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>${pr}${graphic}</wp:inline></w:drawing>`;
  const q = a.pos, H = q.ax ? `<wp:align>${q.ax}</wp:align>` : `<wp:posOffset>${Math.round((q.x || 0) * EMU)}</wp:posOffset>`; return `<w:drawing><wp:anchor distT="45720" distB="45720" distL="114300" distR="114300" simplePos="0" relativeHeight="251659264" behindDoc="${q.back ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="${q.rx || 'column'}">${H}</wp:positionH><wp:positionV relativeFrom="${q.ry || 'paragraph'}"><wp:posOffset>${Math.round((q.y || 0) * EMU)}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>${q.wrap === 'none' ? '<wp:wrapNone/>' : q.wrap === 'topAndBottom' ? '<wp:wrapTopAndBottom/>' : '<wp:wrapSquare wrapText="bothSides"/>'}${pr}${graphic}</wp:anchor></w:drawing>`;
}
/** The same picture with another size, place or description: the rest of its XML stays. */
export function patchDraw(xml, a, root) {
  if (!xml) return null; const e = parseIn(xml, root).firstElementChild, d = e.localName === 'drawing' ? e : deep(e, 'drawing')[0]; if (!d) return xml; const box = kid(d, 'inline') || kid(d, 'anchor'), cx = Math.round(a.w * EMU), cy = Math.round(a.h * EMU), g = kid(box, 'graphic'); for (const x of [kid(box, 'extent'), kid(g, 'graphicData', 'pic', 'spPr', 'xfrm', 'ext')]) if (x) { x.setAttribute('cx', cx); x.setAttribute('cy', cy); } const dp = kid(box, 'docPr'); if (dp && a.alt !== undefined) dp.setAttribute('descr', a.alt || '');
  if (a.pos !== undefined) { const doc = at(kid(box, 'docPr'), 'id') || 9000; return around(a, doc, lean(ser(g), root), cx, cy); } return lean(ser(e), root);
}
function place(b) { const H = kid(b, 'positionH'), V = kid(b, 'positionV'), wrap = kids(b).find((k) => /^wrap/.test(k.localName))?.localName || 'wrapNone'; return { x: num(kid(H, 'posOffset')?.textContent) / EMU, y: num(kid(V, 'posOffset')?.textContent) / EMU, ax: kid(H, 'align')?.textContent || null, ay: kid(V, 'align')?.textContent || null, rx: at(H, 'relativeFrom') || 'column', ry: at(V, 'relativeFrom') || 'paragraph', wrap: { wrapNone: 'none', wrapTopAndBottom: 'topAndBottom' }[wrap] || 'square', back: /^(1|true)$/.test(at(b, 'behindDoc') || ''), d: ['T', 'R', 'B', 'L'].map((k) => num(at(b, 'dist' + k)) / EMU) }; }

/** An empty document. paper: a4 or letter. */
export function newDoc(paper = 'a4') {
  const main = 'word/document.xml', p = fresh(main, DOCX + 'document.main+xml'), [w, h] = paper === 'letter' ? [12240, 15840] : [11906, 16838], sect = `<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="708"/></w:sectPr>`;
  p.set(main, HEAD + `<w:document ${['w', 'r', 'wp', 'a', 'pic', 'mc'].map((k) => `xmlns:${k}="${NS[k]}"`).join(' ')}><w:body><w:p/>${sect}</w:body></w:document>`); p.set('word/styles.xml', HEAD + `<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:asciiTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi" w:eastAsiaTheme="minorEastAsia" w:cstheme="minorBidi"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-IN" w:eastAsia="en-US" w:bidi="hi-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="269" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>${DEFAULTS.Normal}${DEFAULTS.TableNormal}</w:styles>`, DOCX + 'styles+xml'); p.addRel(main, 'styles', 'word/styles.xml');
  p.set('word/settings.xml', HEAD + `<w:settings xmlns:w="${W}"><w:zoom w:percent="100"/><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`, DOCX + 'settings+xml'); p.addRel(main, 'settings', 'word/settings.xml'); p.set('word/theme/theme1.xml', themeXml(DEFAULT_THEME), 'application/vnd.openxmlformats-officedocument.theme+xml'); p.addRel(main, 'theme', 'word/theme/theme1.xml'); return DocFile.open(p.bytes());
}
void drawChart; void describe; void px; void rCss; void symbol;
