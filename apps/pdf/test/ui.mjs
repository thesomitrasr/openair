import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert'; import { serve, launch } from './browser.mjs'; import { sample } from '../src/core/sample.js'; import { checkSeals } from '../src/core/seal.js'; import { PDFDocument, readRequest, listFields } from '../src/core/build.js';
const out = '/tmp/oaui'; fs.mkdirSync(out, { recursive: true }); const srv = await serve(path.resolve('dist')), b = await launch(), phone = { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, acceptDownloads: true, locale: 'en-US' };
const errs = []; const fresh = async (o = {}) => { const c = await b.newContext({ ...phone, ...o }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push('' + e)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); await p.goto(srv.url + '?nosw'); await p.waitForSelector('html[data-app=ready]'); return p; };
let p = await fresh(); const shot = (n) => p.screenshot({ path: `${out}/${n}.png` }), tap = (n) => p.getByRole('button', { name: n, exact: true }).click(), wait = (ms) => p.waitForTimeout(ms);
const pt = async (n, x, y) => { const r = await p.locator('.page').nth(n).boundingBox(), w = await p.locator('.page').nth(n).evaluate((e) => +e.style.getPropertyValue('--w')); return [r.x + x * r.width / w, r.y + y * r.width / w]; };
const click = async (n, x, y) => p.mouse.click(...(await pt(n, x, y)));
const part = process.argv[2];
if (part === 'edit') {
await wait(300); await shot('1-home');
await tap('Try a sample'); await p.waitForSelector('.page[data-ready]'); await wait(400); await shot('2-open');
// form
await p.getByLabel('Renter phone').fill('555 0100'); await p.getByLabel('Renter phone').blur(); await p.getByLabel('Needs parking').check();
// edit: text, change words, highlight, pen, black out
await tap('Edit'); await tap('Text'); await click(0, 330, 60); await p.keyboard.type('Checked by Asha'); await wait(350); await shot('3-text'); await p.keyboard.press('Escape');
await p.keyboard.press('Escape'); await tap('Change words'); await wait(500); await shot('4-lines'); await p.getByRole('button', { name: /^Change: The rent is \$450/ }).click(); await wait(300);
await p.keyboard.press('End'); await p.evaluate(() => { const w = document.querySelector('.words[contenteditable]'); w.textContent = w.textContent.replace('$450', '$425'); w.dispatchEvent(new Event('input', { bubbles: true })); }); await p.keyboard.press('Escape'); await wait(200);
await p.locator('#tray').getByRole('button', { name: 'Remove' }).waitFor(); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Escape');
await tap('Highlight'); await click(0, 150, 412); await wait(300); await tap('Done');
await tap('Pen'); const [x, y] = await pt(0, 400, 470); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 0; i < 30; i++) await p.mouse.move(x + i * 2.2, y + Math.sin(i / 2) * 9); await p.mouse.up(); await tap('Done'); await wait(200); await shot('5-edited');
// find
await tap('Find'); await p.getByLabel('Find words').first().fill('studio'); await p.keyboard.press('Enter'); await wait(500); await shot('6-find'); assert.match(await p.locator('#tray').innerText(), /1 of 4/);
// sign: draw
await p.locator('#scroll').evaluate((e) => e.scrollTo(0, 1e5)); await wait(500); await tap('Sign'); await tap('Signature'); await wait(300); const pad = await p.locator('.pad').boundingBox();
await p.mouse.move(pad.x + 40, pad.y + 120); await p.mouse.down(); for (let i = 0; i < 60; i++) await p.mouse.move(pad.x + 40 + i * 4.2, pad.y + 110 + Math.sin(i / 3) * (46 - i * 0.6) + i * 0.2); await p.mouse.up(); await wait(100); await shot('7-sign'); await tap('Use this'); await wait(400); await shot('8-placed');
const sel = await p.locator('.it.sel').boundingBox(); const [tx, ty] = await pt(1, 160, 258); await p.mouse.move(sel.x + sel.width / 2, sel.y + sel.height / 2); await p.mouse.down(); await p.mouse.move(tx, ty, { steps: 6 }); await p.mouse.up(); await wait(200); await shot('9-signed');
// pages
await tap('Pages'); await wait(900); await p.getByRole('button', { name: 'Page 1', exact: true }).click(); await wait(150); await shot('10-pages'); await tap('Turn'); await wait(700); await shot('11-turned'); await tap('Undo'); await wait(500);
// save, sealed
await tap('Save'); await wait(300); await p.locator('#opt-seal').check(); await p.locator('#sealName').fill('Asha Verma'); await p.locator('#opt-permanent').check(); await shot('12-save');
let [dl] = await Promise.all([p.waitForEvent('download'), tap('Save the PDF')]); await dl.saveAs(out + '/saved.pdf'); let f = new Uint8Array(fs.readFileSync(out + '/saved.pdf')); const s = await checkSeals(f); assert.equal(s[0].state, 'ok'); assert.equal(s[0].name, 'Asha Verma'); assert.equal(listFields(await PDFDocument.load(f)).length, 1, 'only the seal field is left once page 1 is a picture');
// open the sealed file again
await tap('Back to the start'); await wait(500); await shot('13-recent'); let [fc] = await Promise.all([p.waitForEvent('filechooser'), tap('Open a PDF')]); await fc.setFiles(out + '/saved.pdf'); await p.waitForSelector('.page[data-ready]'); await wait(500); await shot('14-sealed'); assert.match(await p.locator('#note').innerText(), /Sealed by Asha Verma/);
}
if (part === 'lock') {
let dl, fc; await tap('Try a sample'); await p.waitForSelector('.page[data-ready]');
await tap('Edit'); await tap('Text'); await click(0, 330, 120); await p.keyboard.insertText('नमस्ते दुनिया'); await p.keyboard.press('Escape'); await wait(200); await tap('Save'); await wait(200); await p.locator('#opt-password').check(); await p.locator('#newPass').fill('open sesame'); [dl] = await Promise.all([p.waitForEvent('download'), tap('Save the PDF')]); await dl.saveAs(out + '/locked.pdf');
await tap('Back to the start'); [fc] = await Promise.all([p.waitForEvent('filechooser'), tap('Open a PDF')]); await fc.setFiles(out + '/locked.pdf'); await p.locator('#askText').fill('wrong'); await tap('Open'); await wait(600); await shot('15-password'); await p.locator('#askText').fill('open sesame'); await tap('Open'); await p.waitForSelector('.page[data-ready]'); await wait(400); await shot('16-hindi');
}
if (part === 'sign') {
let dl, fc, f; await tap('Try a sample'); await p.waitForSelector('.page[data-ready]');
await tap('Sign'); await tap('Ask others'); await p.getByLabel('Name of a person').nth(0).fill('Asha Verma'); await p.getByLabel('Name of a person').nth(1).fill('Leo Park'); await shot('17-people'); await tap('Next'); await wait(300);
await p.locator('#scroll').evaluate((e) => e.scrollTo(0, 1e5)); await wait(500); await click(1, 420, 262); await p.locator('#tray').getByRole('button', { name: 'Date' }).click(); await click(1, 380, 336); await p.locator('#tray').getByRole('button', { name: /^Boxes for Asha/ }).click(); await p.locator('#tray').getByRole('button', { name: 'Signature' }).click(); await click(1, 160, 262); await wait(200); await shot('18-boxes'); await tap('Done'); await tap('Save the file'); await wait(200); [dl] = await Promise.all([p.waitForEvent('download'), tap('Save the PDF')]); await dl.saveAs(out + '/ask.pdf'); assert.equal(readRequest(await PDFDocument.load(fs.readFileSync(out + '/ask.pdf'))).fields.length, 3);
for (const [who, n, file] of [['Asha Verma', 2, 'ask'], ['Leo Park', 1, 'ask1']]) {
  p = await fresh(); [fc] = await Promise.all([p.waitForEvent('filechooser'), tap('Open a PDF')]); await fc.setFiles(`${out}/${file}.pdf`); await p.waitForSelector('.page[data-ready]'); await p.locator('#note').getByRole('button', { name: 'Sign' }).click(); await tap(who); await wait(600); if (n === 2) await shot('19-guided');
  await p.getByRole('button', { name: `Signature for ${who}` }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Type' }).click(); await wait(300); if (n === 2) await shot('20-type'); await tap('Use this'); await wait(500); if (n === 2) { await p.getByRole('button', { name: `Date for ${who}` }).click(); await wait(300); }
  await p.locator('#tray').getByRole('button', { name: 'Save' }).click(); await wait(400); if (n === 1) await shot('21-finish'); [dl] = await Promise.all([p.waitForEvent('download'), tap('Save the PDF')]); await dl.saveAs(`${out}/${n === 2 ? 'ask1' : 'final'}.pdf`);
}
f = new Uint8Array(fs.readFileSync(out + '/final.pdf')); const fin = await PDFDocument.load(f); assert.equal(fin.getPageCount(), 3); assert.equal(readRequest(fin), null); assert.equal((await checkSeals(f))[0].state, 'ok');
}
if (part === 'desk') {
p = await fresh({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false, colorScheme: 'dark' }); await shot('22-desktop-dark'); await tap('Try a sample'); await p.waitForSelector('.page[data-ready]'); await tap('Edit'); await wait(400); await shot('23-desktop-edit');
}
if (part === 'more') { // locked by its maker, other apps' files, working without internet
  const pick = async (f) => { const [fc] = await Promise.all([p.waitForEvent('filechooser'), tap('Open a PDF')]); await fc.setFiles(f); await p.waitForSelector('.page[data-ready]'); };
  await pick('test/files/locked-by-maker.pdf'); assert.match(await p.locator('#note').innerText(), /locked it against changes/); await tap('Sign'); assert.equal(await p.locator('#tray').getByRole('button', { name: 'Signature' }).count(), 0); assert.equal(await p.getByRole('button', { name: 'Save', exact: true }).count(), 0); await shot('24-locked'); await tap('Back to the start');
  await pick('test/files/nested.pdf'); await tap('Edit'); await tap('Change words'); await wait(300); await shot('25-other');
  await tap('Back to the start'); await fs.promises.writeFile('/tmp/oaui/bad.pdf', '%PDF-1.4 nothing here'); { const [fc] = await Promise.all([p.waitForEvent('filechooser'), tap('Open a PDF')]); await fc.setFiles('/tmp/oaui/bad.pdf'); await wait(700); assert.match(await p.locator('#toast').innerText(), /could not be opened|damaged/); }
  await tap('About and licenses'); await wait(300); await shot('26-about'); await tap('OK');
  const c = await b.newContext(phone), q = await c.newPage(); await q.goto(srv.url); await q.evaluate(() => navigator.serviceWorker.ready); await wait(300); await c.setOffline(true); await q.reload(); await q.waitForSelector('html[data-app=ready]'); await q.getByRole('button', { name: 'Try a sample' }).click(); await q.waitForSelector('.page[data-ready]'); await c.setOffline(false);
}
console.log('errors:', [...new Set(errs)]); await b.close(); srv.close(); console.log(part + ' ok');
