import fs from 'node:fs'; import assert from 'node:assert';
import { build, openSource, pageList, PDFDocument, pickPages, listFields } from '../src/core/build.js';
import { sample } from '../src/core/sample.js'; import { makeIdentity, checkSeals } from '../src/core/seal.js';
const out = '/tmp/oapdf'; fs.mkdirSync(out, { recursive: true });
const s = await sample(); fs.writeFileSync(out + '/sample.pdf', s);
const mk = async (b) => ({ sources: { a: { bytes: b } }, base: 'a', pages: pageList(await PDFDocument.load(b), 'a'), assets: {}, form: {}, request: null });
let st = await mk(s);
const T = (text, cx, cy, o = {}) => ({ type: 'text', text, size: 14, w: 120, h: 17.5, cx, cy, angle: 0, color: '#019961', ...o });
st.form = { 'Renter phone': '555 0100', 'Needs parking': true };
st.pages[0].items.push(T('Top left', 80, 20), { type: 'tick', cx: 300, cy: 40, w: 20, h: 20, color: '#000000', angle: 0 }, { type: 'hl', cx: 200, cy: 100, w: 200, h: 20, color: '#019961' });
fs.writeFileSync(out + '/edited.pdf', await build(st));
// turned pages: text must read upright at the top left of what you see
for (const r of [90, 180, 270]) { const t = await mk(s); const p = t.pages[1]; p.rot = r; if (r % 180) [p.w, p.h] = [p.h, p.w]; p.items.push(T('Upright ' + r, 80, 20)); t.pages = [p]; fs.writeFileSync(`${out}/rot${r}.pdf`, await build(t)); }
// a removed page is really gone, with its fields
const d = await mk(s); d.pages.shift(); const db = await build(d); fs.writeFileSync(out + '/deleted.pdf', db); assert.equal(listFields(await PDFDocument.load(db)).length, 0);
// duplicate, merge, blank
const m = await mk(s); m.sources.b = { bytes: s }; m.pages.push({ ...m.pages[0], items: [] }, ...pageList(await PDFDocument.load(s), 'b'), { src: null, rot: 0, base: 0, w: 300, h: 300, items: [T('blank', 80, 20)] });
const mb = await build(m); assert.equal((await PDFDocument.load(mb)).getPageCount(), 6); fs.writeFileSync(out + '/merged.pdf', mb);
// seal
const id = await makeIdentity('Asha Verma'); const sealed = await build(st, { sealAs: id, reason: 'Signed' }); fs.writeFileSync(out + '/sealed.pdf', sealed);
let c = await checkSeals(sealed); assert.equal(c[0].state, 'ok'); assert.equal(c[0].name, 'Asha Verma');
const bad = sealed.slice(); bad[2000] ^= 1; c = await checkSeals(bad).catch(() => [{ state: 'changed' }]); assert.notEqual(c[0]?.state, 'ok');
const added = new Uint8Array(sealed.length + 4); added.set(sealed); assert.equal((await checkSeals(added))[0].state, 'added');
// password
const lock = await build(st, { password: 'pássword' }); fs.writeFileSync(out + '/locked.pdf', lock);
await assert.rejects(openSource(lock, 'nope')); const op = await openSource(lock, 'pássword'); assert(op.wasLocked); assert.equal((await PDFDocument.load(op.bytes)).getPageCount(), 2); fs.writeFileSync(out + '/unlocked.pdf', op.bytes);
assert.deepEqual(pickPages('1-3, 5 last', 6), [0, 1, 2, 4, 5]); assert.throws(() => pickPages('9', 3));
console.log('core ok');
