// The same app at phone size:  ELECTRON=... APP=... SHOTS=... node test/phone.mjs
import { start, wait, ok, end } from './client.mjs'; import fs from 'node:fs';
const shots = process.env.SHOTS; fs.mkdirSync(shots, { recursive: true }); const a = await start(process.env.APP, { size: '390x800' }), c = (n, x) => a.call(n, x);
try {
  await a.shot(shots + '/home.png'); let k = await c('look'); const num = r => { const m = new RegExp('\\[(\\d+)\\] [a-z ]+ "' + r).exec(k); if (!m) throw new Error('no ' + r); return { element: +m[1] }; };
  k = await c('tap', num('Phone')); for (const b of ['top', 'search', 'list', 'button', 'tabs']) await c('add_block', { block: b }); await c('press_key', { key: 'Escape' }); await wait(300);
  for (const t of ['Add', 'Blocks', 'Boards', 'Layers', 'Colors', 'AI']) { k = await c('look'); k = await c('tap', num(t)); await wait(150); await a.shot(`${shots}/${t}.png`); }
  k = await c('tap', num('Add')); k = await c('tap', num('Text')); await wait(200); await a.shot(shots + '/item.png'); ok('words added on a phone', (await c('get_state')).items.at(-1).type === 'text'); await c('play'); await wait(300); await a.shot(shots + '/play.png'); await c('play', { on: false }); k = await c('look'); k = await c('tap', num('Save')); await wait(200); await a.shot(shots + '/save.png'); ok('save window on a phone', /PNG picture/.test(k));
} catch (x) { ok('ran to the end', false, x.message); } finally { a.stop(); } end();
