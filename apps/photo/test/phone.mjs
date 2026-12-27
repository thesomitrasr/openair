// The same app at phone size:  ELECTRON=... APP=... MEDIA=... SHOTS=... node test/phone.mjs
import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const M = process.env.MEDIA, shots = process.env.SHOTS; fs.mkdirSync(shots, { recursive: true }); const folder = fs.mkdtempSync('/tmp/oa-folder-'); for (const f of fs.readdirSync(M)) fs.copyFileSync(M + '/' + f, folder + '/' + f);
const a = await start(process.env.APP, { folder, size: '390x800' }), c = (n, x) => a.call(n, x);
try {
  await a.shot(shots + '/home.png'); await c('open_picture', { file: 'Hills.jpg' }); await wait(300); let k = await c('look'); const num = r => { const m = new RegExp('\\[(\\d+)\\] [a-z ]+ "' + r).exec(k); if (!m) throw new Error('no ' + r); return { element: +m[1] }; };
  for (const t of ['Filters', 'Crop', 'Text', 'Draw', 'Add', 'Retouch', 'Layers', 'AI', 'Light']) { k = await c('tap', num(t)); await wait(150); await a.shot(`${shots}/${t}.png`); }
  k = await c('tap', num('Text')); k = await c('tap', num('Headline')); await wait(200); await a.shot(shots + '/words.png'); const s = await c('get_state'); ok('words added on a phone', s.layers.length === 1 && s.layers[0].text === 'HEADLINE', s.layers);
  k = await c('look'); k = await c('tap', num('Save')); await wait(200); await a.shot(shots + '/save.png'); ok('save window on a phone', /JPG, small/.test(k));
} catch (x) { ok('ran to the end', false, x.message); } finally { a.stop(); } end();
