// The same app at phone size:  ELECTRON=... APP=... SHOTS=... node test/phone.mjs
import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const shots = process.env.SHOTS + '/phone'; fs.mkdirSync(shots, { recursive: true }); const a = await start(process.env.APP, { size: process.env.SIZE || '390x800', env: { GPU: '--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist' } }), c = (n, x) => a.call(n, x);
try {
  await a.shot(shots + '/home.png'); let k = await c('look'); const num = r => { const m = new RegExp('\\[(\\d+)\\] [a-z ]+ "' + r).exec(k); if (!m) throw new Error('no ' + r); return { element: +m[1] }; };
  k = await c('tap', num('Try an example')); await wait(900); await a.shot(shots + '/example.png'); ok('the example opens', (await c('get_state')).items.length > 20);
  for (const t of ['Shapes', 'Things', 'List', 'Scene', 'AI']) { k = await c('look'); k = await c('tap', num(t)); await wait(700); await a.shot(`${shots}/${t}.png`); }
  k = await c('tap', num('Shapes')); await wait(300); k = await c('look'); k = await c('tap', num('Heart')); await wait(300); await a.shot(shots + '/item.png'); ok('a heart on a phone', (await c('get_state')).items.at(-1).type === 'heart'); k = await c('look'); k = await c('tap', num('Save')); await wait(200); await a.shot(shots + '/save.png'); ok('save window on a phone', /3D model, GLB/.test(k));
} catch (x) { ok('ran to the end', false, x.message); } finally { a.stop(); } end();
