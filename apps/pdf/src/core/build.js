// Turns an open document (its pages, edits, form answers) into a PDF file. No screen needed: runs in a browser and in Node.
import {
  PDFDocument, PDFName, PDFDict, PDFArray, PDFRef, PDFStream, PDFRawStream, PDFNumber, PDFBool, PDFHexString, StandardFonts,
  PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList, PDFPageTree,
  degrees, pushGraphicsState, popGraphicsState, concatTransformationMatrix, setGraphicsState, setLineWidth, setLineCap, setLineJoin,
  setStrokingRgbColor, setFillingRgbColor, moveTo, lineTo, appendBezierCurve, stroke, fill, rectangle, beginText, endText, setFontAndSize, setTextMatrix, showText, drawObject,
} from '@cantoo/pdf-lib';
import { displayMatrix, displaySize, itemMatrix, smooth, MARKS, LINE, BASE } from './geometry.js';
import { reserveSeal, seal } from './seal.js';
import { APP } from '../name.js';

export const N = (s) => PDFName.of(s);
const FONTS = { sans: ['Helvetica', 'HelveticaBold'], serif: ['TimesRoman', 'TimesRomanBold'], mono: ['Courier', 'CourierBold'] };
export const rgbOf = (c) => { const n = parseInt((c || '#000000').slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

/** Opens a PDF for work. Gives plain bytes without a password, so the rest never has to think about it. */
export async function openSource(bytes, password) {
  const o = { updateMetadata: false, throwOnInvalidObject: false };
  let doc, locked = false;
  try { doc = await PDFDocument.load(bytes, o); }
  catch (e) { if (!/encrypt/i.test(e.message)) throw e; locked = true; doc = await PDFDocument.load(bytes, { ...o, password: password ?? '' }); delete doc.context.trailerInfo.Encrypt; sweep(doc, new Set()); }
  const plain = locked ? await doc.save({ useObjectStreams: true, updateFieldAppearances: false }) : bytes;
  return { bytes: plain, wasLocked: locked };
}

export function pageList(doc, src) {
  return doc.getPages().map((p, index) => {
    const r = (((p.getRotation().angle % 360) + 360) % 360), s = displaySize(p.getCropBox(), r);
    return { src, index, rot: 0, base: r, w: s.w, h: s.h, items: [] };
  });
}

/** Can the PDF's built-in fonts write this? If not (Hindi, for example), the text is drawn as a sharp picture. */
const EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
export const plainText = (s) => [...s].every((c) => { const n = c.codePointAt(0); return n === 10 || (n >= 32 && n < 127) || (n >= 160 && n < 256) || EXTRA.includes(c); });

function dropFields(doc, dead) {
  const form = doc.catalog.lookupMaybe(N('AcroForm'), PDFDict); if (!form) return;
  const keep = (ref) => { // true if the field still has a place on a page that stays
    const f = doc.context.lookup(ref); if (!(f instanceof PDFDict)) return false;
    const kids = f.lookupMaybe(N('Kids'), PDFArray);
    if (kids) { for (let i = kids.size() - 1; i >= 0; i--) if (!keep(kids.get(i))) kids.remove(i); return kids.size() > 0; }
    const p = f.get(N('P'));
    if (p instanceof PDFRef) return !dead.has(p);
    return doc.getPages().some((pg) => pg.node.Annots()?.asArray().includes(ref));
  };
  const fields = form.lookupMaybe(N('Fields'), PDFArray); if (!fields) return;
  for (let i = fields.size() - 1; i >= 0; i--) if (!keep(fields.get(i))) fields.remove(i);
  form.delete(N('XFA'));
}

/** Removes everything the file no longer uses, so a deleted or blacked-out page is really gone. */
function sweep(doc, dead) {
  const c = doc.context, seen = new Set(), todo = Object.values(c.trailerInfo).filter(Boolean);
  while (todo.length) {
    const o = todo.pop();
    if (o instanceof PDFRef) { if (seen.has(o) || dead.has(o)) continue; seen.add(o); const v = c.lookup(o); if (v) todo.push(v); }
    else if (o instanceof PDFDict) todo.push(...o.values());
    else if (o instanceof PDFArray) todo.push(...o.asArray());
    else if (o instanceof PDFStream) todo.push(...o.dict.values());
  }
  for (const [ref] of c.enumerateIndirectObjects()) if (!seen.has(ref)) c.delete(ref);
}

/** Puts exactly these pages in the file, in this order, in one flat list. */
function order(doc, pages) {
  const root = doc.context.obj({ Type: 'Pages', Kids: pages.map((p) => p.ref), Count: pages.length }), ref = doc.context.register(PDFPageTree.fromMapWithContext(new Map(root.entries()), doc.context));
  for (const p of pages) { // what a page took from its old parents, it now holds itself
    for (const k of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) { const v = p.node.getInheritableAttribute(N(k)); if (v && !p.node.has(N(k))) p.node.set(N(k), v); }
  }
  for (const p of pages) p.node.set(N('Parent'), ref);
  doc.catalog.set(N('Pages'), ref); doc.pageCount = pages.length; doc.pageCache.invalidate(); doc.pageMap.clear();
  for (const p of pages) doc.pageMap.set(p.node, p);
}

const path = (pts, w, h, ops, flip = true) => { for (const [k, ...n] of smooth(pts)) { const q = n.map((v, i) => (i % 2 ? (flip ? h - v * h : v * h) : v * w)); ops.push(k === 'M' ? moveTo(...q) : k === 'L' ? lineTo(...q) : appendBezierCurve(...q)); } };

async function drawItems(doc, page, items, ctx) {
  if (!items.length) return;
  const r = (((page.getRotation().angle % 360) + 360) % 360), box = page.getCropBox(), H = displaySize(box, r).h;
  const ops = [pushGraphicsState(), concatTransformationMatrix(...displayMatrix(box, r))];
  const res = (kind, o) => (kind === 'x' ? page.node.newXObject('OA', o) : kind === 'f' ? page.node.newFontDictionary('OA', o) : page.node.newExtGState('OA', o));
  for (const it of items) {
    ops.push(pushGraphicsState(), concatTransformationMatrix(...itemMatrix(it, H)));
    const col = rgbOf(it.color);
    if (it.opacity !== undefined || it.type === 'hl') { const a = it.opacity ?? 0.4; ops.push(setGraphicsState(res('g', doc.context.obj({ Type: 'ExtGState', ca: a, CA: a, ...(it.type === 'hl' || it.marker ? { BM: 'Multiply' } : {}) })))); }
    if (it.bg) ops.push(setFillingRgbColor(...rgbOf(it.bg)), rectangle(-1, it.h - it.size * 1.23, it.w + 2, it.size * 1.18), fill());
    if (it.type === 'text') {
      if (plainText(it.text)) {
        const f = await ctx.font(it.font || 'sans', it.bold), key = res('f', f.ref), lines = it.text.split('\n');
        ops.push(beginText(), setFillingRgbColor(...col), setFontAndSize(key, it.size));
        lines.forEach((l, i) => ops.push(setTextMatrix(1, 0, 0, 1, 0, it.h - it.size * (LINE * i + BASE)), showText(f.encodeText(l))));
        ops.push(endText());
      } else {
        if (!ctx.textImage) throw new Error('This text needs the app window, because the letters are not in the PDF\'s own fonts: ' + it.text.slice(0, 30));
        const im = await doc.embedPng(await ctx.textImage(it)); await im.embed();
        ops.push(concatTransformationMatrix(it.w, 0, 0, it.h, 0, 0), drawObject(res('x', im.ref)));
      }
    } else if (it.type === 'image') {
      const im = await ctx.image(it.asset);
      ops.push(concatTransformationMatrix(it.w, 0, 0, it.h, 0, 0), drawObject(res('x', im.ref)));
    } else if (it.type === 'ink') {
      ops.push(setStrokingRgbColor(...col), setLineWidth(it.width), setLineCap(1), setLineJoin(1));
      for (const p of it.paths) { path(p, it.w, it.h, ops); ops.push(stroke()); }
    } else if (MARKS[it.type]) {
      ops.push(setStrokingRgbColor(...col), setLineWidth(Math.max(1, it.h * 0.12)), setLineCap(1), setLineJoin(1));
      for (const p of MARKS[it.type]) { p.forEach(([x, y], i) => ops.push((i ? lineTo : moveTo)(x * it.w, it.h - y * it.h))); ops.push(stroke()); }
    } else if (it.type === 'box') ops.push(setStrokingRgbColor(...col), setLineWidth(it.width || 1.5), rectangle(0, 0, it.w, it.h), stroke());
    else if (it.type === 'hl' || it.type === 'cover' || it.type === 'redact') ops.push(setFillingRgbColor(...(it.type === 'redact' ? [0, 0, 0] : it.type === 'cover' ? rgbOf(it.color || '#ffffff') : col)), rectangle(0, 0, it.w, it.h), fill());
    ops.push(popGraphicsState());
  }
  ops.push(popGraphicsState());
  page.node.normalize();
  const c = doc.context;
  page.node.wrapContentStreams(c.getPushGraphicsStateContentStream(), c.getPopGraphicsStateContentStream());
  page.node.addContentStream(c.register(c.contentStream(ops)));
}

export function fillForm(doc, values, notes) {
  const form = doc.getForm(); if (form.hasXFA()) form.deleteXFA();
  for (const [name, v] of Object.entries(values)) {
    const f = form.getFieldMaybe(name); if (!f) { notes?.push(name); continue; }
    if (f instanceof PDFTextField) { if (plainText(String(v))) { const m = f.getMaxLength(); f.setText(m ? String(v).slice(0, m) : String(v)); } else { f.acroField.dict.set(N('V'), PDFHexString.fromText(String(v))); f.acroField.dict.oaOther = true; } }
    else if (f instanceof PDFCheckBox) v && v !== 'Off' ? f.check() : f.uncheck();
    else if (f instanceof PDFRadioGroup) { if (v && f.getOptions().includes(String(v))) f.select(String(v)); else if (v && f.acroField.getOnValues().includes(N(String(v)))) f.acroField.setValue(N(String(v))); }
    else if (f instanceof PDFDropdown) { if (v) f.select(String(v), false); else f.clear(); }
    else if (f instanceof PDFOptionList) f.select([].concat(v).map(String));
  }
  return form;
}

export function listFields(doc) {
  return doc.getForm().getFields().map((f) => {
    const o = { name: f.getName(), kind: 'other' };
    try {
      if (f instanceof PDFTextField) Object.assign(o, { kind: 'text', value: f.getText() || '' });
      else if (f instanceof PDFCheckBox) Object.assign(o, { kind: 'tick box', value: f.isChecked() });
      else if (f instanceof PDFRadioGroup) Object.assign(o, { kind: 'choice', value: f.getSelected() || '', options: f.getOptions() });
      else if (f instanceof PDFDropdown || f instanceof PDFOptionList) Object.assign(o, { kind: 'choice', value: f.getSelected()[0] || '', options: f.getOptions() });
    } catch { /* an odd field: name only */ }
    return o;
  });
}

const REQ = N('OpenAirSign');
export function readRequest(doc) {
  try { const v = doc.catalog.lookup(REQ); if (!(v instanceof PDFHexString)) return null; const r = JSON.parse(v.decodeText()); return r?.v === 1 && Array.isArray(r.people) && Array.isArray(r.fields) ? r : null; } catch { return null; }
}

/** The last page: who signed, when, and the sum of the file they were given. */
async function recordPage(doc, rec, ctx) {
  const page = doc.addPage([595.28, 841.89]), items = []; let y = 64;
  const text = (t, size, o = {}) => { const w = ctx.measure ? ctx.measure(t, size, o) : 480; items.push({ type: 'text', text: t, size, color: '#0A2922', w, h: size * LINE, cx: 56 + w / 2, cy: y + size * LINE / 2, ...o }); y += size * LINE + (o.gap ?? 4); };
  text('Signing record', 24, { bold: true, gap: 10 });
  text(rec.title, 12, { gap: 18 });
  for (const p of rec.people) { text(p.name, 13, { bold: true }); text(p.what, 10); text(p.when, 10, { gap: 14 }); }
  y += 8;
  if (rec.sum) { text('Sum of the file before signing (SHA-256)', 10, { bold: true }); text(rec.sum, 9, { font: 'mono', gap: 14 }); }
  text('Names were written by the person who prepared this file. Times come from their own devices.', 9);
  text(`Made with ${APP}.`, 9);
  await drawItems(doc, page, items, ctx);
}

/**
 * state = { sources:{id:{bytes}}, base, pages:[{src,index,rot,base,w,h,items}], assets:{id:{mime,bytes}}, form, request }
 * opt = { textImage(item), rasterize(bytes, [pageNumbers]), recode(jpeg), flatten, permanent, small, password, record, sealAs, reason, measure }
 */
export async function build(state, opt = {}, pictures = null) {
  const first = state.sources[state.base];
  const doc = first ? await PDFDocument.load(first.bytes, { updateMetadata: false, throwOnInvalidObject: false }) : await PDFDocument.create();
  const fonts = {}, images = {};
  const ctx = {
    textImage: opt.textImage, measure: opt.measure,
    font: (f, b) => (fonts[f + !!b] ||= doc.embedFont(StandardFonts[(FONTS[f] || FONTS.sans)[b ? 1 : 0]])),
    image: (id) => (images[id] ||= (async () => { const a = state.assets[id], im = a.mime === 'image/png' ? await doc.embedPng(a.bytes) : await doc.embedJpg(a.bytes); await im.embed(); return im; })()),
  };
  // Answers first, so that a flattened or pictured page shows them.
  const filled = Object.keys(state.form || {}).length;
  if (filled) {
    const form = fillForm(doc, state.form), odd = form.getFields().filter((f) => f.acroField.dict.oaOther);
    for (const f of odd) { // letters outside the built-in fonts: draw the answer, then take the field away
      const text = state.form[f.getName()];
      for (const w of f.acroField.getWidgets()) {
        const i = doc.getPages().findIndex((p) => p.ref === w.P() || p.node.Annots()?.asArray().some((r) => doc.context.lookup(r) === w.dict)); if (i < 0) continue;
        const q = w.getRectangle(), pg = doc.getPage(i), crop = pg.getCropBox(), size = Math.min(12, q.height / LINE);
        const it = { type: 'text', text, size, w: opt.measure ? opt.measure(text, size, {}) : q.width, h: size * LINE, color: '#000000' };
        if (pg.getRotation().angle % 360 === 0) await drawItems(doc, pg, [{ ...it, cx: q.x - crop.x + 2 + it.w / 2, cy: crop.height - (q.y - crop.y) - q.height / 2 }], ctx);
      }
      form.removeField(f);
    }
    form.updateFieldAppearances();
  }
  if (opt.flatten && doc.catalog.has(N('AcroForm'))) { try { doc.getForm().flatten(); } catch { /* damaged form: leave it as it is */ } }

  const own = doc.getPages(), others = {}, used = new Set(), out = [];
  for (const [i, p] of state.pages.entries()) {
    if (pictures?.[i]) {
      const q = pictures[i], im = await doc.embedJpg(q.jpeg), pg = doc.addPage([p.w, p.h]);
      pg.drawImage(im, { x: 0, y: 0, width: p.w, height: p.h }); out.push({ pg }); continue;
    }
    if (p.src === null) { out.push({ pg: doc.addPage([p.w, p.h]), p }); continue; }
    let pg;
    if (p.src === state.base && !used.has(p.index)) { pg = own[p.index]; used.add(p.index); }
    else {
      const from = p.src === state.base ? doc : (others[p.src] ||= await (async () => { const o = await PDFDocument.load(state.sources[p.src].bytes, { updateMetadata: false, throwOnInvalidObject: false }); if (o.catalog.has(N('AcroForm'))) try { o.getForm().flatten(); } catch { /* keep as is */ } return o; })());
      [pg] = await doc.copyPages(from, [p.index]);
    }
    pg.setRotation(degrees((p.base + p.rot) % 360)); out.push({ pg, p });
  }
  order(doc, out.map((o) => o.pg));
  for (const { pg, p } of out) if (p) await drawItems(doc, pg, p.items, ctx);
  const dead = new Set(own.filter((p) => !out.some((o) => o.pg === p)).map((p) => p.ref));
  if (dead.size) { for (const k of ['StructTreeRoot', 'MarkInfo', 'Outlines', 'PageLabels', 'OpenAction']) doc.catalog.delete(N(k)); dropFields(doc, dead); }

  if (!pictures && opt.rasterize) { // second pass: blacked-out pages become pictures, so nothing stays under the black
    const need = state.pages.flatMap((p, i) => (p.items.some((it) => it.type === 'redact' || (opt.permanent && (it.type === 'cover' || it.bg))) ? [i] : []));
    if (need.length) { const pics = await opt.rasterize(await doc.save({ updateFieldAppearances: false }), need); return build(state, opt, Object.fromEntries(need.map((n, i) => [n, pics[i]]))); }
  } else if (!opt.rasterize && state.pages.some((p) => p.items.some((it) => it.type === 'redact'))) throw new Error('Blacking out needs the app window.');

  if (state.request && state.request.fields.some((f) => !f.done)) doc.catalog.set(REQ, PDFHexString.fromText(JSON.stringify(state.request))); else doc.catalog.delete(REQ);
  if (opt.record) await recordPage(doc, opt.record, ctx);
  if (opt.small && opt.recode) await shrink(doc, opt.recode);
  doc.setProducer(APP); doc.setModificationDate(new Date());
  if (opt.sealAs) reserveSeal(doc, { name: opt.sealAs.name, reason: opt.reason });
  await doc.flush(); sweep(doc, dead);
  if (opt.password) doc.encrypt({ userPassword: opt.password, ownerPassword: opt.password, permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } });
  const bytes = await doc.save({ useObjectStreams: !opt.sealAs, updateFieldAppearances: false });
  return opt.sealAs ? seal(bytes, opt.sealAs) : bytes;
}

/** Makes the photos inside a PDF smaller. */
async function shrink(doc, recode) {
  for (const [ref, o] of doc.context.enumerateIndirectObjects()) {
    if (!(o instanceof PDFRawStream) || o.dict.lookup(N('Subtype')) !== N('Image')) continue;
    const f = o.dict.lookup(N('Filter')), cs = o.dict.lookup(N('ColorSpace'));
    const only = f instanceof PDFArray ? (f.size() === 1 ? f.lookup(0) : null) : f;
    if (only !== N('DCTDecode') || o.dict.has(N('Decode')) || o.contents.length < 40000) continue;
    const n = cs === N('DeviceRGB') ? 3 : cs === N('DeviceGray') ? 1 : cs instanceof PDFArray && cs.lookup(0) === N('ICCBased') ? cs.lookup(1).dict.lookup(N('N')).asNumber() : 0;
    if (n !== 3) continue;
    const q = await recode(o.contents); if (!q || q.jpeg.length > o.contents.length * 0.85) continue;
    const s = PDFRawStream.of(o.dict, q.jpeg);
    o.dict.set(N('Width'), PDFNumber.of(q.w)); o.dict.set(N('Height'), PDFNumber.of(q.h)); o.dict.set(N('ColorSpace'), N('DeviceRGB')); o.dict.set(N('BitsPerComponent'), PDFNumber.of(8)); o.dict.delete(N('DecodeParms'));
    doc.context.assign(ref, s);
  }
}

/** Pages like "1-3, 5, last" to a list of positions starting at 0. */
export function pickPages(text, count) {
  const one = (s) => { const n = s.trim().toLowerCase() === 'last' ? count : parseInt(s, 10); if (!(n >= 1 && n <= count)) throw new Error(`There is no page "${s.trim()}". The file has ${count}.`); return n - 1; };
  if (text === undefined || text === null || /^\s*(all)?\s*$/i.test(String(text))) return [...Array(count).keys()];
  return [...new Set(String(text).split(/[,;\s]+(?![-\s])/).filter(Boolean).flatMap((part) => { const [a, b] = part.split(/\s*[-–]\s*/), x = one(a), y = b === undefined ? x : one(b); return Array.from({ length: Math.abs(y - x) + 1 }, (_, i) => (x <= y ? x + i : x - i)); }))];
}
export { PDFDocument, PDFBool };
