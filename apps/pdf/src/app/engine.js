// Shows PDFs (Mozilla's pdf.js) and makes pictures of pages and of text.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { LINE, BASE, displaySize } from '../core/geometry.js';
const here = new URL('.', document.baseURI).href;
pdfjs.GlobalWorkerOptions.workerSrc = here + 'pdf.worker.mjs';
export async function startWorker() { // a worker from a blob works in more places than one from a file
  try { const r = await fetch(here + 'pdf.worker.mjs'); if (r.ok) pdfjs.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })); } catch { /* keep the plain address */ }
}
const extra = { cMapUrl: here + 'cmaps/', cMapPacked: true, standardFontDataUrl: here + 'standard_fonts/', wasmUrl: here + 'wasm/', iccUrl: here + 'iccs/' };
export const NeedPassword = 'NeedPassword';
export async function show(bytes, password) {
  const t = pdfjs.getDocument({ data: bytes.slice(), password, ...extra, isEvalSupported: false, enableXfa: false });
  t.onPassword = () => { t.destroy(); };
  try { return await t.promise; } catch (e) { if (e?.name === 'PasswordException' || /password|destroyed/i.test(e?.message)) throw Object.assign(new Error('This file has a password.'), { code: NeedPassword }); throw new Error('This file could not be opened as a PDF.'); }
}
export async function lockedAgainstChanges(doc) { const p = await doc.getPermissions(); return !!p && ![...p].includes(pdfjs.PermissionFlag.MODIFY_CONTENTS); }

const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** Draws page n (from 0) at a scale. forms: leave the answer boxes out, because the app shows its own. */
export async function draw(doc, n, scale, turn = 0, forms = false) {
  const page = await doc.getPage(n + 1), v = page.getViewport({ scale, rotation: (page.rotate + turn) % 360 }), c = sheetOf(v.width, v.height), x = c.getContext('2d', { alpha: false });
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  const task = page.render({ canvasContext: x, canvas: c, viewport: v, annotationMode: forms ? pdfjs.AnnotationMode.ENABLE_FORMS : pdfjs.AnnotationMode.ENABLE });
  await task.promise; return c;
}
/** Answer boxes on a page, in points as you see them. */
export async function widgets(doc, n, turn) {
  const page = await doc.getPage(n + 1), v = page.getViewport({ scale: 1, rotation: (page.rotate + turn) % 360 });
  return (await page.getAnnotations({ intent: 'display' })).filter((a) => a.subtype === 'Widget' && a.fieldName && !a.hidden && a.fieldType !== 'Sig' && !a.pushButton).map((a) => { const m = v.transform, at = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], [x1, y1] = at(a.rect[0], a.rect[1]), [x2, y2] = at(a.rect[2], a.rect[3]); return { ...a, x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) }; });
}
/** The lines of text on a page, in points as you see them. */
export async function lines(doc, n, turn) {
  const page = await doc.getPage(n + 1), v = page.getViewport({ scale: 1, rotation: (page.rotate + turn) % 360 }), t = await page.getTextContent(), out = [];
  for (const it of t.items) {
    if (!it.str) continue;
    const m = pdfjs.Util.transform(v.transform, it.transform), size = Math.hypot(m[2], m[3]) || 1, angle = Math.round((Math.atan2(m[1], m[0]) * 180) / Math.PI);
    if (angle) { continue; } // sideways text: left alone
    const x = m[4], base = m[5], w = it.width, last = out[out.length - 1];
    if (last && Math.abs(last.base - base) < size * 0.2 && x - (last.x + last.w) < size * 1.2 && x - (last.x + last.w) > -size * 0.4) { if (x - (last.x + last.w) > size * 0.18 && !/\s$/.test(last.text) && it.str !== ' ') { last.text += ' '; last.at.push([last.text.length, x]); } last.at.push([last.text.length, x]); last.text += it.str; last.w = Math.max(last.w, x + w - last.x); last.size = Math.max(last.size, it.str.trim() ? size : 0); continue; }
    if (!it.str.trim()) continue;
    const fam = t.styles[it.fontName]?.fontFamily || ''; let bold = false; try { bold = page.commonObjs.has(it.fontName) && /bold|black|heavy/i.test(page.commonObjs.get(it.fontName).name || ''); } catch { /* not loaded yet */ }
    out.push({ text: it.str, x, base, w, size, at: [[0, x]], font: /mono/.test(fam) ? 'mono' : fam === 'serif' ? 'serif' : 'sans', bold });
  }
  return out.map((l) => ({ ...l, y: l.base - l.size * 0.88, h: l.size * 1.12 }));
}
/** Where characters a..b of a line are (close enough to mark them). */
export function span(l, a, b) {
  const pos = (i) => { let k = 0; while (k + 1 < l.at.length && l.at[k + 1][0] <= i) k++; const [i0, x0] = l.at[k], [i1, x1] = l.at[k + 1] || [l.text.length, l.x + l.w]; const seg = l.text.slice(i0, i1); if (!seg) return x0; const all = width(seg, l.size, l) || 1; return x0 + ((x1 - x0) * width(l.text.slice(i0, i), l.size, l)) / all; };
  const x = pos(a), e = b >= l.text.length ? l.x + l.w : pos(b); return { x, y: l.y, w: e - x, h: l.h };
}

export const CSS = { sans: 'Helvetica, Arial, "Liberation Sans", Roboto, sans-serif', serif: '"Times New Roman", Times, "Liberation Serif", Tinos, serif', mono: '"Courier New", Courier, "Liberation Mono", monospace' };
const pen = sheetOf(1, 1).getContext('2d'), fontOf = (size, o) => `${o.bold ? 700 : 400} ${size}px ${CSS[o.font] || CSS.sans}`;
export function width(text, size, o = {}) { pen.font = fontOf(100, o); return (Math.max(...text.split('\n').map((l) => pen.measureText(l).width)) * size) / 100; }
const bytesOf = async (c, type, q) => new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, type, q))).arrayBuffer());
export async function textImage(it) {
  const k = Math.min(6, 2400 / Math.max(it.w, it.h)), c = sheetOf(it.w * k, it.h * k), x = c.getContext('2d'); x.font = fontOf(it.size * k, it); x.fillStyle = it.color || '#000';
  it.text.split('\n').forEach((l, i) => x.fillText(l, 0, it.size * k * (LINE * i + BASE))); return bytesOf(c, 'image/png');
}
export async function rasterize(bytes, list) {
  const doc = await show(bytes), out = [];
  for (const n of list) { const p = await doc.getPage(n + 1), s = p.getViewport({ scale: 1 }), c = await draw(doc, n, Math.min(200 / 72, 3600 / Math.max(s.width, s.height))); out.push({ jpeg: await bytesOf(c, 'image/jpeg', 0.9) }); }
  doc.loadingTask.destroy(); return out;
}
export async function recode(jpeg) {
  try { const b = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' })), k = Math.min(1, 1500 / Math.max(b.width, b.height)), c = sheetOf(b.width * k, b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return { jpeg: await bytesOf(c, 'image/jpeg', 0.68), w: c.width, h: c.height }; } catch { return null; }
}
/** Any picture file to a PNG or JPEG the PDF can hold. */
export async function picture(file, max = 2400) {
  let b; try { b = await createImageBitmap(file); } catch { throw new Error(`"${file.name || 'This picture'}" could not be read as a picture.`); }
  const k = Math.min(1, max / Math.max(b.width, b.height));
  if (k === 1 && file.type === 'image/jpeg') { const raw = new Uint8Array(await file.arrayBuffer()); if (!turned(raw)) return { mime: 'image/jpeg', bytes: raw, w: b.width, h: b.height }; }
  const c = sheetOf(b.width * k, b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  const mime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'; return { mime, bytes: await bytesOf(c, mime, 0.9), w: c.width, h: c.height };
}
const turned = (b) => { for (let i = 2; i < Math.min(b.length, 65536) - 10;) { if (b[i] !== 0xff) return false; const m = b[i + 1], n = b[i + 2] * 256 + b[i + 3]; if (m === 0xe1) { const le = b[i + 10] === 0x49, g = (o) => (le ? b[o] + b[o + 1] * 256 : b[o] * 256 + b[o + 1]), t = i + 10, ifd = t + (le ? b[t + 4] + b[t + 5] * 256 : b[t + 6] * 256 + b[t + 7]); for (let k = 0, c = g(ifd); k < c; k++) if (g(ifd + 2 + k * 12) === 0x112) return g(ifd + 10 + k * 12) > 1; } if (m === 0xda) return false; i += 2 + n; } return false; };
/** A signature from a picture: the paper goes, the ink stays, the edges are cut. */
export async function inkFrom(source, clean) {
  const k = Math.min(1, 1000 / Math.max(source.width, source.height)), c = sheetOf(source.width * k, source.height * k), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  if (clean) { const l = []; for (let i = 0; i < p.length; i += 64) l.push(p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11); l.sort((a, b) => a - b); const paper = l[Math.floor(l.length * 0.7)], ink = Math.min(l[Math.floor(l.length * 0.01)], paper - 40); for (let i = 0; i < p.length; i += 4) { const v = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11, a = Math.max(0, Math.min(1, (paper - 18 - v) / Math.max(20, (paper - ink) * 0.55))); p[i + 3] = Math.min(p[i + 3], a * 255); } x.putImageData(d, 0, 0); }
  let x1 = c.width, y1 = c.height, x2 = -1, y2 = -1; for (let i = 3; i < p.length; i += 4) if (p[i] > 40) { const q = (i >> 2) % c.width, r = Math.floor((i >> 2) / c.width); if (q < x1) x1 = q; if (q > x2) x2 = q; if (r < y1) y1 = r; if (r > y2) y2 = r; }
  if (x2 < 0) return null; const w = x2 - x1 + 9, h = y2 - y1 + 9, o = sheetOf(w, h); o.getContext('2d').drawImage(c, x1 - 4, y1 - 4, w, h, 0, 0, w, h); return { mime: 'image/png', bytes: await bytesOf(o, 'image/png'), w, h };
}
export { displaySize, bytesOf };
